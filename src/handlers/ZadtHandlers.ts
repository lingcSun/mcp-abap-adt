import { stringify } from "../lib/results.js";
import { McpError, ErrorCode } from "../lib/errors.js";
import { BaseHandler } from "./BaseHandler.js";
import type { ToolDefinition } from "../types/tools.js";
import {
  ZadtClient,
  isZadtError,
  type TextElement,
  type TextElementCategory,
  type ObjectVersion,
} from "@lingc-sun/abap-zadt-api";
import type { ADTClient } from "@lingc-sun/abap-adt-api";
import type { SourceCache } from "../lib/sourceCache.js";

const CATEGORIES = new Set<TextElementCategory>([
  "symbols",
  "selections",
  "headings",
]);
const VERSIONS = new Set<ObjectVersion>([
  "active",
  "inactive",
  "workingArea",
]);

/**
 * ZADT-only tools (`zadt_*`). Never calls `/sap/bc/adt` for lock/activate.
 */
export class ZadtHandlers extends BaseHandler {
  constructor(
    adtclient: ADTClient | undefined,
    cache: SourceCache,
    private readonly zadt?: ZadtClient,
  ) {
    super(adtclient, cache);
  }

  private get zadtClient(): ZadtClient {
    if (!this.zadt)
      throw new McpError(
        ErrorCode.InvalidParams,
        "Configure SAP_URL, SAP_USER and SAP_PASSWORD or SAP_BEARER_TOKEN",
      );
    return this.zadt;
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "zadt_probe",
        description:
          "Probe ZADT-API (/sap/bc/zadt_api). Isolated from standard ADT.",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "zadt_discovery",
        description:
          "List ZADT polyfill collections (JSON discovery). Not ADT Atom discovery.",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "zadt_get_textelements",
        description:
          "GET /sap/bc/zadt_api/programs/{program}/textelements/{category}.",
        inputSchema: {
          type: "object",
          properties: {
            program: { type: "string", description: "Program name (PROG/P)" },
            category: {
              type: "string",
              enum: ["symbols", "selections", "headings"],
            },
            language: { type: "string", optional: true },
            version: {
              type: "string",
              enum: ["active", "inactive", "workingArea"],
              optional: true,
            },
          },
          required: ["program", "category"],
        },
      },
      {
        name: "zadt_set_textelements",
        description:
          "POST replace program textelements category. Requires ADT lockHandle; activate via standard ADT after write. Default version=inactive.",
        inputSchema: {
          type: "object",
          properties: {
            program: { type: "string", description: "Program name (PROG/P)" },
            category: {
              type: "string",
              enum: ["symbols", "selections", "headings"],
            },
            lockHandle: {
              type: "string",
              description: "Lock handle from ADT lock on the program",
            },
            text_elements: {
              type: "array",
              description: "Full replacement set for this category",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  text: { type: "string" },
                  max_length: { type: "number", optional: true },
                },
                required: ["id", "text"],
              },
            },
            language: { type: "string", optional: true },
            version: {
              type: "string",
              enum: ["active", "inactive", "workingArea"],
              optional: true,
            },
          },
          required: ["program", "category", "lockHandle", "text_elements"],
        },
      },
    ];
  }

  async handle(toolName: string, args: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case "zadt_probe":
        return this.wrap(() => this.zadtClient.probe());
      case "zadt_discovery":
        return this.wrap(() => this.zadtClient.discovery());
      case "zadt_get_textelements":
        return this.handleGet(args);
      case "zadt_set_textelements":
        return this.handleSet(args);
      default:
        throw new McpError(
          ErrorCode.MethodNotFound,
          `Unknown zadt tool: ${toolName}`,
        );
    }
  }

  private async handleGet(args: Record<string, unknown>) {
    const program = String(args.program ?? "");
    const category = String(args.category ?? "") as TextElementCategory;
    this.assertCategory(category);
    const language =
      typeof args.language === "string" && args.language
        ? args.language
        : undefined;
    const version = this.parseVersion(args.version, "active");
    return this.wrap(() =>
      this.zadtClient.getTextElements(program, category, { language, version }),
    );
  }

  private async handleSet(args: Record<string, unknown>) {
    const program = String(args.program ?? "");
    const category = String(args.category ?? "") as TextElementCategory;
    this.assertCategory(category);
    const lockHandle = String(args.lockHandle ?? "");
    if (!lockHandle)
      throw new McpError(ErrorCode.InvalidParams, "lockHandle is required");
    if (!Array.isArray(args.text_elements))
      throw new McpError(ErrorCode.InvalidParams, "text_elements must be an array");
    const textElements = args.text_elements as TextElement[];
    const language =
      typeof args.language === "string" && args.language
        ? args.language
        : undefined;
    const version = this.parseVersion(args.version, "inactive");
    return this.wrap(() =>
      this.zadtClient.setTextElements(program, category, textElements, {
        lockHandle,
        language,
        version,
      }),
    );
  }

  private assertCategory(category: TextElementCategory) {
    if (!CATEGORIES.has(category))
      throw new McpError(
        ErrorCode.InvalidParams,
        "category must be symbols, selections, or headings",
      );
  }

  private parseVersion(
    raw: unknown,
    fallback: ObjectVersion,
  ): ObjectVersion {
    const version =
      typeof raw === "string" && raw ? (raw as ObjectVersion) : fallback;
    if (!VERSIONS.has(version))
      throw new McpError(
        ErrorCode.InvalidParams,
        "version must be active, inactive, or workingArea",
      );
    return version;
  }

  private async wrap<T>(fn: () => Promise<T>) {
    const startTime = performance.now();
    try {
      const result = await fn();
      this.trackRequest(startTime, true);
      return {
        content: [
          {
            type: "text",
            text: stringify({ source: "zadt", result }),
          },
        ],
      };
    } catch (error: unknown) {
      this.trackRequest(startTime, false);
      if (isZadtError(error))
        throw new McpError(
          ErrorCode.InternalError,
          `ZADT ${error.httpStatus}: ${error.message}`,
        );
      throw error;
    }
  }
}
