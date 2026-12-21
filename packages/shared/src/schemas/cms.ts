import { z } from 'zod';

const NonEmptyString = z.string().trim().min(1);

const EditorialHeaderFields = {
  eyebrow: NonEmptyString,
  headlinePrimary: NonEmptyString,
  headlineMuted: NonEmptyString,
};

const ImageRefSchema = z.object({
  url: NonEmptyString,
  alt: NonEmptyString,
  caption: z.string().trim().optional(),
});

export const HeroSectionSchema = z.object({
  ...EditorialHeaderFields,
  subtitle: NonEmptyString,
  ctaLabel: NonEmptyString,
  ctaHref: NonEmptyString,
  imageUrl: NonEmptyString,
  imageAlt: NonEmptyString,
  secondaryCtaLabel: z.string().trim().optional(),
  secondaryCtaHref: z.string().trim().optional(),
  showIntroPreloader: z.boolean().optional(),
});

export const OutsideBentoSectionSchema = z.object({
  ...EditorialHeaderFields,
  description: z.string().trim().optional(),
  highlights: z
    .array(
      z.object({
        title: NonEmptyString,
        description: NonEmptyString,
        iconKey: z.string().trim().optional(),
      }),
    )
    .min(1),
  images: z.array(ImageRefSchema).min(1),
});

export const DiningSectionSchema = z.object({
  ...EditorialHeaderFields,
  body: NonEmptyString,
  highlights: z.array(NonEmptyString).optional(),
  ctaLabel: z.string().trim().optional(),
  ctaHref: z.string().trim().optional(),
  imageUrl: NonEmptyString,
  imageAlt: NonEmptyString,
  secondaryImageUrl: z.string().trim().optional(),
  secondaryImageAlt: z.string().trim().optional(),
});

export const DayTimelineSectionSchema = z.object({
  ...EditorialHeaderFields,
  entries: z
    .array(
      z.object({
        timeLabel: NonEmptyString,
        title: NonEmptyString,
        description: NonEmptyString,
        imageUrl: z.string().trim().optional(),
        imageAlt: z.string().trim().optional(),
      }),
    )
    .min(1),
});

export const HeritageStorySectionSchema = z.object({
  ...EditorialHeaderFields,
  body: NonEmptyString,
  quote: z.string().trim().optional(),
  ctaLabel: z.string().trim().optional(),
  ctaHref: z.string().trim().optional(),
  primaryImageUrl: NonEmptyString,
  primaryImageAlt: NonEmptyString,
  secondaryImageUrl: z.string().trim().optional(),
  secondaryImageAlt: z.string().trim().optional(),
  floatingImages: z.array(ImageRefSchema).optional(),
});

export const ArrivalSectionSchema = z.object({
  ...EditorialHeaderFields,
  description: NonEmptyString,
  directions: z
    .array(
      z.object({
        mode: NonEmptyString,
        title: NonEmptyString,
        durationLabel: NonEmptyString,
        details: NonEmptyString,
      }),
    )
    .min(1),
  ctaLabel: z.string().trim().optional(),
  ctaHref: z.string().trim().optional(),
});

export const PreFooterSectionSchema = z.object({
  eyebrow: z.string().trim().optional(),
  headlinePrimary: NonEmptyString,
  headlineMuted: NonEmptyString,
  description: z.string().trim().optional(),
  primaryCtaLabel: NonEmptyString,
  primaryCtaHref: NonEmptyString,
  secondaryCtaLabel: z.string().trim().optional(),
  secondaryCtaHref: z.string().trim().optional(),
  imageUrl: z.string().trim().optional(),
  imageAlt: z.string().trim().optional(),
});

export const AboutStorySectionSchema = z.object({
  ...EditorialHeaderFields,
  paragraphs: z.array(NonEmptyString).min(1),
  imageUrl: z.string().trim().optional(),
  imageAlt: z.string().trim().optional(),
  floatingImages: z.array(ImageRefSchema).optional(),
});

export const AboutValuesSectionSchema = z.object({
  ...EditorialHeaderFields,
  values: z
    .array(
      z.object({
        title: NonEmptyString,
        description: NonEmptyString,
        iconKey: z.string().trim().optional(),
      }),
    )
    .min(1),
});

export const AboutTimelineSectionSchema = z.object({
  ...EditorialHeaderFields,
  milestones: z
    .array(
      z.object({
        yearOrTime: NonEmptyString,
        title: NonEmptyString,
        description: NonEmptyString,
      }),
    )
    .min(1),
});

export const LegalBodySectionSchema = z.object({
  title: NonEmptyString,
  effectiveDate: NonEmptyString,
  summary: z.string().trim().optional(),
  bodyMarkdown: NonEmptyString,
});

export const MenuShowcaseCardSchema = z.object({
  title: NonEmptyString,
  subtitle: z.string().trim().optional(),
  href: NonEmptyString,
  imageUrl: NonEmptyString,
  imageAlt: NonEmptyString,
});

export const MenuShowcaseSectionSchema = z.object({
  eyebrow: z.string().trim().optional(),
  featuredCard: MenuShowcaseCardSchema,
  topCard: MenuShowcaseCardSchema,
  bottomCard: MenuShowcaseCardSchema,
});

export const CmsSectionSchemas = {
  hero: HeroSectionSchema,
  outside_bento: OutsideBentoSectionSchema,
  dining: DiningSectionSchema,
  day_timeline: DayTimelineSectionSchema,
  heritage_story: HeritageStorySectionSchema,
  arrival: ArrivalSectionSchema,
  pre_footer: PreFooterSectionSchema,
  about_story: AboutStorySectionSchema,
  about_values: AboutValuesSectionSchema,
  about_timeline: AboutTimelineSectionSchema,
  legal_body: LegalBodySectionSchema,
  menu_showcase: MenuShowcaseSectionSchema,
} as const;

export type CmsSectionKey = keyof typeof CmsSectionSchemas;

export type CmsSectionContent<K extends CmsSectionKey> = z.infer<
  (typeof CmsSectionSchemas)[K]
>;
