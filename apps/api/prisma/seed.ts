import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { buildSeedData } from './seed-data';

function loadEnvIfMissing(): void {
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../.env'),
  ];

  for (const envPath of candidates) {
    if (!existsSync(envPath)) {
      continue;
    }
    const content = readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) {
        continue;
      }
      const key = line.slice(0, eqIdx).trim();
      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

async function main(): Promise<void> {
  loadEnvIfMissing();

  const prisma = new PrismaClient();
  const data = buildSeedData();

  try {
    console.log('Seeding Grand Hanthana database...');

    for (const asset of data.mediaAssets) {
      await prisma.mediaAsset.upsert({
        where: { id: asset.id },
        update: {
          storagePath: asset.storagePath,
          mediumPath: asset.mediumPath,
          thumbPath: asset.thumbPath,
          width: asset.width,
          height: asset.height,
          sizeBytes: asset.sizeBytes,
          altText: asset.altText,
        },
        create: {
          ...asset,
        },
      });
    }

    const existingSiteSetting = await prisma.siteSetting.findUnique({
      where: { id: 'default' },
      select: { defaultOgImageId: true },
    });

    await prisma.siteSetting.upsert({
      where: { id: 'default' },
      update:
        existingSiteSetting && !existingSiteSetting.defaultOgImageId && data.siteSetting.defaultOgImageId
          ? { defaultOgImageId: data.siteSetting.defaultOgImageId }
          : {},
      create: {
        ...data.siteSetting,
      },
    });

    const mealPlanIdsByCode = new Map<string, string>();
    for (const plan of data.mealPlans) {
      const saved = await prisma.mealPlan.upsert({
        where: { code: plan.code },
        update: {},
        create: {
          code: plan.code,
          name: plan.name,
          description: plan.description,
          applicableTier: plan.applicableTier,
          pricePerAdultPerNightUsd: plan.pricePerAdultPerNightUsd,
          pricePerAdultPerNightLkr: plan.pricePerAdultPerNightLkr,
          childDiscountPct: plan.childDiscountPct,
          isActive: plan.isActive,
          sortOrder: plan.sortOrder,
        },
      });
      mealPlanIdsByCode.set(saved.code, saved.id);
    }

    for (const cat of data.roomCategories) {
      const intlDefaultMealPlanId =
        mealPlanIdsByCode.get(cat.intlDefaultMealPlanCode) ?? null;
      const localDefaultMealPlanId =
        mealPlanIdsByCode.get(cat.localDefaultMealPlanCode) ?? null;

      const existingCat = await prisma.roomCategory.findUnique({
        where: { slug: cat.slug },
        select: { featuredImageId: true, galleryImageIds: true },
      });

      const catMediaBackfill: {
        featuredImageId?: string;
        galleryImageIds?: string[];
      } = {};
      if (existingCat && !existingCat.featuredImageId) {
        catMediaBackfill.featuredImageId = cat.featuredImageId;
      }
      if (existingCat && existingCat.galleryImageIds.length === 0) {
        catMediaBackfill.galleryImageIds = cat.galleryImageIds;
      }

      const savedCategory = await prisma.roomCategory.upsert({
        where: { slug: cat.slug },
        update: catMediaBackfill,
        create: {
          slug: cat.slug,
          name: cat.name,
          badgeLabel: cat.badgeLabel,
          shortDescription: cat.shortDescription,
          fullDescription: cat.fullDescription,
          sizeSqm: cat.sizeSqm,
          bedConfig: cat.bedConfig,
          viewLabel: cat.viewLabel,
          amenitiesJson: cat.amenitiesJson,
          includedPerksJson: cat.includedPerksJson,
          intlBaseRateUsd: cat.intlBaseRateUsd,
          intlBaseGuests: cat.intlBaseGuests,
          intlMaxGuests: cat.intlMaxGuests,
          intlExtraGuestRateUsd: cat.intlExtraGuestRateUsd,
          intlDefaultMealPlanId,
          localBaseRateLkr: cat.localBaseRateLkr,
          localBaseGuests: cat.localBaseGuests,
          localMaxGuests: cat.localMaxGuests,
          localExtraGuestRateLkr: cat.localExtraGuestRateLkr,
          localDefaultMealPlanId,
          bookingComUrl: cat.bookingComUrl,
          otaToggleEnabled: cat.otaToggleEnabled,
          featuredImageId: cat.featuredImageId,
          galleryImageIds: cat.galleryImageIds,
          sortOrder: cat.sortOrder,
          isPublished: cat.isPublished,
          metaTitle: cat.metaTitle,
          metaDescription: cat.metaDescription,
        },
      });

      for (const unit of cat.units) {
        const savedUnit = await prisma.roomUnit.upsert({
          where: { unitCode: unit.unitCode },
          update: {},
          create: {
            categoryId: savedCategory.id,
            unitCode: unit.unitCode,
            displayName: unit.displayName,
            floorLabel: unit.floorLabel,
            notes: unit.notes,
            isActive: unit.isActive,
            directBookingPaused: unit.directBookingPaused,
          },
        });

        const existingFeed = await prisma.icalExportFeed.findFirst({
          where: {
            roomUnitId: savedUnit.id,
          },
        });

        if (!existingFeed) {
          await prisma.icalExportFeed.create({
            data: {
              roomUnitId: savedUnit.id,
              channelLabel: unit.exportChannelLabel,
              exportToken: unit.exportToken,
              includeOtherOtaBlocks: true,
              isActive: true,
            },
          });
        }
      }
    }

    for (const extra of data.extraServices) {
      const existingExtra = await prisma.extraService.findUnique({
        where: { slug: extra.slug },
        select: { imageId: true },
      });

      await prisma.extraService.upsert({
        where: { slug: extra.slug },
        update:
          existingExtra && !existingExtra.imageId && extra.imageId
            ? { imageId: extra.imageId }
            : {},
        create: {
          slug: extra.slug,
          name: extra.name,
          category: extra.category,
          description: extra.description,
          pricingMode: extra.pricingMode,
          priceUsd: extra.priceUsd,
          priceLkr: extra.priceLkr,
          applyServiceCharge: extra.applyServiceCharge,
          requiresNotes: extra.requiresNotes,
          supportsReturnOption: extra.supportsReturnOption,
          imageId: extra.imageId ?? null,
          isActive: extra.isActive,
          sortOrder: extra.sortOrder,
        },
      });
    }

    for (const exp of data.experiences) {
      const existingExp = await prisma.experience.findUnique({
        where: { slug: exp.slug },
        select: { heroImageId: true, galleryImageIds: true },
      });
      const expMediaBackfill: {
        heroImageId?: string;
        galleryImageIds?: string[];
      } = {};
      if (existingExp && !existingExp.heroImageId) {
        expMediaBackfill.heroImageId = exp.heroImageId;
      }
      if (existingExp && existingExp.galleryImageIds.length === 0) {
        expMediaBackfill.galleryImageIds = exp.galleryImageIds;
      }

      await prisma.experience.upsert({
        where: { slug: exp.slug },
        update: expMediaBackfill,
        create: {
          slug: exp.slug,
          title: exp.title,
          subtitle: exp.subtitle,
          category: exp.category,
          summary: exp.summary,
          descriptionMarkdown: exp.descriptionMarkdown,
          durationLabel: exp.durationLabel,
          priceNote: exp.priceNote,
          heroImageId: exp.heroImageId,
          galleryImageIds: exp.galleryImageIds,
          sortOrder: exp.sortOrder,
          isPublished: exp.isPublished,
          metaTitle: exp.metaTitle,
          metaDescription: exp.metaDescription,
        },
      });
    }

    for (const attr of data.attractions) {
      const existingAttr = await prisma.attraction.findUnique({
        where: { id: attr.id },
        select: { imageId: true },
      });

      await prisma.attraction.upsert({
        where: { id: attr.id },
        update: existingAttr && !existingAttr.imageId ? { imageId: attr.imageId } : {},
        create: {
          id: attr.id,
          name: attr.name,
          distanceKm: attr.distanceKm,
          driveTimeLabel: attr.driveTimeLabel,
          description: attr.description,
          imageId: attr.imageId,
          sortOrder: attr.sortOrder,
          isPublished: attr.isPublished,
        },
      });
    }

    for (const item of data.galleryItems) {
      await prisma.galleryItem.upsert({
        where: { id: item.id },
        update: {},
        create: {
          id: item.id,
          mediaAssetId: item.mediaAssetId,
          category: item.category,
          caption: item.caption,
          sortOrder: item.sortOrder,
          isFeatured: item.isFeatured,
          isPublished: item.isPublished,
        },
      });
    }

    for (const testimonial of data.testimonials) {
      const existingTestimonial = await prisma.testimonial.findUnique({
        where: { id: testimonial.id },
        select: { avatarMediaId: true },
      });
      await prisma.testimonial.upsert({
        where: { id: testimonial.id },
        update:
          existingTestimonial && !existingTestimonial.avatarMediaId && testimonial.avatarMediaId
            ? { avatarMediaId: testimonial.avatarMediaId }
            : {},
        create: {
          id: testimonial.id,
          guestName: testimonial.guestName,
          originCountry: testimonial.originCountry,
          sourceLabel: testimonial.sourceLabel,
          roomLabel: testimonial.roomLabel,
          rating: testimonial.rating,
          quote: testimonial.quote,
          avatarMediaId: testimonial.avatarMediaId ?? null,
          sortOrder: testimonial.sortOrder,
          isPublished: testimonial.isPublished,
        },
      });
    }

    for (const faq of data.faqItems) {
      await prisma.faqItem.upsert({
        where: { id: faq.id },
        update: {},
        create: {
          id: faq.id,
          pageScope: faq.pageScope,
          question: faq.question,
          answer: faq.answer,
          sortOrder: faq.sortOrder,
          isPublished: faq.isPublished,
        },
      });
    }

    for (const page of data.cmsPages) {
      const savedPage = await prisma.cmsPage.upsert({
        where: { slug: page.slug },
        update: {},
        create: {
          slug: page.slug,
          metaTitle: page.metaTitle,
          metaDescription: page.metaDescription,
        },
      });

      for (const section of page.sections) {
        const existingSection = await prisma.cmsSection.findUnique({
          where: {
            pageId_sectionKey: {
              pageId: savedPage.id,
              sectionKey: section.sectionKey,
            },
          },
          select: { contentJson: true },
        });

        let backfillContent: Record<string, unknown> | null = null;
        if (existingSection && existingSection.contentJson && typeof existingSection.contentJson === 'object') {
          const cur = existingSection.contentJson as Record<string, unknown>;
          const seedContent = section.contentJson as Record<string, unknown>;
          if (
            section.sectionKey === 'outside_bento' &&
            Array.isArray(cur.images) &&
            cur.images.length < 5 &&
            Array.isArray(seedContent.images)
          ) {
            backfillContent = { ...cur, images: seedContent.images };
          } else if (
            (section.sectionKey === 'heritage_story' || section.sectionKey === 'about_story') &&
            !Array.isArray(cur.floatingImages) &&
            Array.isArray(seedContent.floatingImages)
          ) {
            backfillContent = { ...cur, floatingImages: seedContent.floatingImages };
          } else if (
            page.slug === 'accommodation' &&
            section.sectionKey === 'pre_footer' &&
            !cur.imageUrl &&
            seedContent.imageUrl
          ) {
            backfillContent = {
              ...cur,
              headlinePrimary: seedContent.headlinePrimary,
              headlineMuted: seedContent.headlineMuted,
              description: seedContent.description,
              primaryCtaLabel: seedContent.primaryCtaLabel,
              secondaryCtaLabel: seedContent.secondaryCtaLabel,
              secondaryCtaHref: seedContent.secondaryCtaHref,
              imageUrl: seedContent.imageUrl,
              imageAlt: seedContent.imageAlt,
            };
          } else if (
            page.slug === 'experiences' &&
            section.sectionKey === 'hero' &&
            cur.headlinePrimary === 'Forest trails,'
          ) {
            backfillContent = seedContent;
          } else if (
            page.slug === 'experiences' &&
            section.sectionKey === 'pre_footer' &&
            cur.headlinePrimary === 'Custom hikes'
          ) {
            backfillContent = seedContent;
          }
        }

        await prisma.cmsSection.upsert({
          where: {
            pageId_sectionKey: {
              pageId: savedPage.id,
              sectionKey: section.sectionKey,
            },
          },
          update: backfillContent ? { contentJson: backfillContent as object } : {},
          create: {
            pageId: savedPage.id,
            sectionKey: section.sectionKey,
            sortOrder: section.sortOrder,
            isVisible: section.isVisible,
            contentJson: section.contentJson as object,
          },
        });
      }
    }

    const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;

    if (adminEmail && adminPassword && adminPassword.length >= 8) {
      const passwordHash = await argon2.hash(adminPassword, {
        type: argon2.argon2id,
      });

      await prisma.user.upsert({
        where: { email: adminEmail.toLowerCase() },
        update: {},
        create: {
          email: adminEmail.toLowerCase(),
          passwordHash,
          name: 'Grand Hanthana Super Admin',
          role: UserRole.SUPER_ADMIN,
          isActive: true,
        },
      });
      console.log(`Ensured initial SUPER_ADMIN account for ${adminEmail.toLowerCase()}.`);
    } else {
      console.warn(
        'SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (min 8 chars) not configured — skipping initial SUPER_ADMIN seed.',
      );
    }

    console.log('Seed completed cleanly.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
