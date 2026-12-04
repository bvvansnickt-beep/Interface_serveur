import { Portal } from "@/components/Portal";
import { getServersConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function HomePage(): Promise<React.JSX.Element> {
  const servers = await getServersConfig();
  return <Portal servers={servers} refreshIntervalMs={Number(process.env.REFRESH_INTERVAL_MS) || 30000} />;
}
