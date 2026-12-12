import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { HardwareConfig, PortalRuntimeConfig, ServerConfig, ServiceConfig } from "@/types/homelab";

const defaultPath = path.join(process.cwd(), "config", "servers.json");
const examplePath = path.join(process.cwd(), "config", "servers.example.json");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, pathLabel: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Configuration invalide : ${pathLabel} doit être une chaîne non vide.`);
  }
  return value.trim();
}

function parseService(value: unknown, label: string): ServiceConfig {
  if (!isRecord(value)) throw new Error(`Configuration invalide : ${label} doit être un objet.`);
  const url = parseOptionalString(value.url, `${label}.url`);
  if (url) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error(`Configuration invalide : ${label}.url doit être une URL absolue.`);
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error(`Configuration invalide : ${label}.url doit utiliser HTTP ou HTTPS.`);
    }
    if (parsedUrl.username || parsedUrl.password) {
      throw new Error(`Configuration invalide : ${label}.url ne doit pas contenir d'identifiants.`);
    }
  }
  return {
    id: requireString(value.id, `${label}.id`),
    name: requireString(value.name, `${label}.name`),
    ...(url ? { url } : {}),
    icon: requireString(value.icon, `${label}.icon`),
    category: requireString(value.category, `${label}.category`),
    description: requireString(value.description, `${label}.description`),
  };
}

function parseOptionalString(value: unknown, label: string): string | undefined {
  if (value === undefined) return undefined;
  return requireString(value, label);
}

function parseHardware(value: unknown, label: string): HardwareConfig | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) throw new Error(`Configuration invalide : ${label} doit être un objet.`);
  return {
    cpuModel: parseOptionalString(value.cpuModel, `${label}.cpuModel`),
    gpuModel: parseOptionalString(value.gpuModel, `${label}.gpuModel`),
    ramTotal: parseOptionalString(value.ramTotal, `${label}.ramTotal`),
    storage: parseOptionalString(value.storage, `${label}.storage`),
    os: parseOptionalString(value.os, `${label}.os`),
  };
}

function parseServices(value: unknown, label: string, serviceIds: Set<string>): ServiceConfig[] {
  if (!Array.isArray(value)) throw new Error(`Configuration invalide : ${label} doit être un tableau.`);
  return value.map((service: unknown, serviceIndex: number) => {
    const parsed = parseService(service, `${label}[${serviceIndex}]`);
    if (serviceIds.has(parsed.id)) throw new Error(`Configuration invalide : identifiant service dupliqué (${parsed.id}).`);
    serviceIds.add(parsed.id);
    return parsed;
  });
}

function validateConfig(value: unknown): PortalRuntimeConfig {
  if (!isRecord(value) || !Array.isArray(value.servers) || value.servers.length === 0) {
    throw new Error("Configuration invalide : servers doit être un tableau non vide.");
  }
  const serverIds = new Set<string>();
  const serviceIds = new Set<string>();
  const servers = value.servers.map((entry: unknown, index: number): ServerConfig => {
    const label = `servers[${index}]`;
    if (!isRecord(entry) || !Array.isArray(entry.services)) {
      throw new Error(`Configuration invalide : ${label} doit contenir un tableau services.`);
    }
    const id = requireString(entry.id, `${label}.id`);
    if (serverIds.has(id)) throw new Error(`Configuration invalide : identifiant serveur dupliqué (${id}).`);
    serverIds.add(id);
    const services = parseServices(entry.services, `${label}.services`, serviceIds);
    const metricsUrl = parseOptionalString(entry.metricsUrl, `${label}.metricsUrl`);
    if (metricsUrl) {
      let parsedMetricsUrl: URL;
      try {
        parsedMetricsUrl = new URL(metricsUrl);
      } catch {
        throw new Error(`Configuration invalide : ${label}.metricsUrl doit être une URL absolue.`);
      }
      if ((parsedMetricsUrl.protocol !== "http:" && parsedMetricsUrl.protocol !== "https:") || parsedMetricsUrl.username || parsedMetricsUrl.password) {
        throw new Error(`Configuration invalide : ${label}.metricsUrl doit être une URL HTTP(S) sans identifiants.`);
      }
    }
    return {
      id,
      name: requireString(entry.name, `${label}.name`),
      host: requireString(entry.host, `${label}.host`),
      description: requireString(entry.description, `${label}.description`),
      rackUnit: parseOptionalString(entry.rackUnit, `${label}.rackUnit`),
      role: parseOptionalString(entry.role, `${label}.role`),
      hardware: parseHardware(entry.hardware, `${label}.hardware`),
      metricsUrl,
      services,
    };
  });
  const unassignedServices = value.unassignedServices === undefined
    ? []
    : parseServices(value.unassignedServices, "unassignedServices", serviceIds);
  return { servers, unassignedServices };
}

async function readConfig(filePath: string): Promise<PortalRuntimeConfig> {
  const content = await readFile(filePath, "utf8");
  let data: unknown;
  try {
    data = JSON.parse(content) as unknown;
  } catch {
    throw new Error("Le fichier de configuration JSON est mal formé.");
  }
  return validateConfig(data);
}

export async function getRuntimeConfig(): Promise<PortalRuntimeConfig> {
  const configuredPath = process.env.CONFIG_PATH || defaultPath;
  const configPath = path.isAbsolute(configuredPath) ? configuredPath : path.resolve(process.cwd(), configuredPath);
  try {
    return await readConfig(configPath);
  } catch (error: unknown) {
    if (isRecord(error) && error.code === "ENOENT" && configPath === defaultPath) {
      return readConfig(examplePath);
    }
    throw error;
  }
}

export async function getServersConfig(): Promise<ServerConfig[]> {
  return (await getRuntimeConfig()).servers;
}
