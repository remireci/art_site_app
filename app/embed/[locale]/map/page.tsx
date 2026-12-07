import { getMapData } from "@/lib/map/getMapData";
import EmbedMapClient from "@/components/embed/EmbedMapClient";

export default async function EmbedMapPage(
  props: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<{
      city?: string;
      partner?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { locale } = params;
  const city = searchParams.city || "";
  const partner = searchParams.partner || "";

  const { locations, exhibitions } = await getMapData();

  return (
    <main className="fixed inset-0 overflow-hidden">
      <EmbedMapClient
        locations={locations}
        exhibitions={exhibitions}
        locale={locale}
        city={city}
        partner={partner}
      />
    </main>
  );
}
