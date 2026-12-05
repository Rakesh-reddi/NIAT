import { NextResponse } from "next/server";
import { getDataStore } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const store = getDataStore();
    const [campaign, colleges] = await Promise.all([
      store.getCampaignBySlug(slug),
      store.listColleges(),
    ]);

    if (!campaign || !["active", "paused", "completed"].includes(campaign.status)) {
      return NextResponse.json(
        { error: "Campaign not found." },
        { status: 404 }
      );
    }

    // Return ONLY public non-sensitive campaign & college dropdown data
    return NextResponse.json({
      campaign: {
        id: campaign.id,
        code: campaign.code,
        slug: campaign.slug,
        name: campaign.name,
        description: campaign.description,
        status: campaign.status,
        mode: campaign.mode,
        workshop_at: campaign.workshop_at,
        settings: {
          hero_headline: campaign.settings.hero_headline,
          hero_subheadline: campaign.settings.hero_subheadline,
          value_proposition: campaign.settings.value_proposition,
          target_geography: campaign.settings.target_geography,
          audience_eligibility: campaign.settings.audience_eligibility,
          channels: campaign.settings.channels,
          disclaimer: campaign.settings.disclaimer,
        },
      },
      colleges: colleges.map((c) => ({
        id: c.id,
        short_code: c.short_code,
        name: c.name,
        city: c.city,
        state: c.state,
        relevant_branches: c.relevant_branches,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load campaign details.",
      },
      { status: 500 }
    );
  }
}
