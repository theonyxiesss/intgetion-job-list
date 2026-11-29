// The canonical skill catalog is owned by @intgetion/taxonomy (server-only root).
// The platform keeps only the renderer of its own migration 0003, so a test can
// check that the module's catalog still matches what the cloud DB was seeded with.
import { expandCatalog } from "@intgetion/taxonomy";

export { SKILL_CATALOG, expandCatalog } from "@intgetion/taxonomy";

type ExpandedSkill = ReturnType<typeof expandCatalog>[number];

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

export function renderSkillSeedSql(
  skills: readonly ExpandedSkill[] = expandCatalog(),
): string {
  const skillValues = skills
    .map(
      (entry) =>
        `  (${quote(entry.slug)}, ${quote(entry.nameEn)}, ${quote(entry.nameRu)}, ${quote(entry.category)})`,
    )
    .join(",\n");
  const aliasValues = skills
    .flatMap((entry) =>
      entry.aliases.map((alias) => `  (${quote(alias)}, ${quote(entry.slug)})`),
    )
    .join(",\n");

  return `INSERT INTO public.skills (slug, name_en, name_ru, category)
VALUES
${skillValues}
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ru = EXCLUDED.name_ru,
  category = EXCLUDED.category;

INSERT INTO public.skills_aliases (alias_normalized, skill_id)
SELECT v.alias_normalized, s.id
FROM (VALUES
${aliasValues}
) AS v(alias_normalized, slug)
JOIN public.skills s ON s.slug = v.slug
ON CONFLICT (alias_normalized) DO UPDATE SET
  skill_id = EXCLUDED.skill_id;
`;
}

export function renderSkillsMigration(): string {
  return `-- Migration 0003: skills, aliases, suggestions, canonical bootstrap.
-- Seed runs before RLS so the migration role can insert without a policy.
-- Repeating the inserts is safe: conflicts update names and alias targets only.

-- On the hosted project the migration role cannot create schemas or
-- extensions, so each step runs only when it is still missing (D40).
-- There pg_trgm and the grant are set up once by the postgres role.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
    CREATE SCHEMA extensions;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE EXTENSION pg_trgm WITH SCHEMA extensions;
  END IF;
  IF NOT has_schema_privilege('app_rw', 'extensions', 'USAGE') THEN
    GRANT USAGE ON SCHEMA extensions TO app_rw;
  END IF;
END
$$;

DO $$
DECLARE
  sim_schema text;
BEGIN
  SELECT n.nspname
  INTO sim_schema
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.proname = 'similarity'
    AND pg_get_function_identity_arguments(p.oid) = 'text, text'
  ORDER BY n.nspname
  LIMIT 1;

  IF sim_schema IS NULL THEN
    RAISE EXCEPTION 'pg_trgm similarity(text, text) is not installed';
  END IF;

  EXECUTE format(
    'CREATE OR REPLACE FUNCTION public.skill_similarity(left_text text, right_text text)
     RETURNS real
     LANGUAGE sql
     STABLE
     AS $fn$ SELECT %I.similarity(left_text, right_text) $fn$',
    sim_schema
  );
END
$$;

REVOKE ALL ON FUNCTION public.skill_similarity(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.skill_similarity(text, text) TO app_rw;

CREATE TABLE public.skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ru text NOT NULL,
  category text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT skills_category_check CHECK (
    category IN (
      'engineering',
      'data',
      'design',
      'product',
      'marketing',
      'sales',
      'support',
      'operations',
      'finance',
      'hr'
    )
  )
);

CREATE TABLE public.skills_aliases (
  alias_normalized text PRIMARY KEY,
  skill_id uuid NOT NULL REFERENCES public.skills (id) ON DELETE CASCADE,
  CONSTRAINT skills_aliases_normalized_check CHECK (char_length(alias_normalized) >= 1)
);

CREATE INDEX skills_aliases_skill_id_idx ON public.skills_aliases (skill_id);

CREATE TABLE public.skill_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_text text NOT NULL,
  normalized text NOT NULL UNIQUE,
  source text NOT NULL,
  occurrences integer NOT NULL DEFAULT 1,
  status moderation_status NOT NULL DEFAULT 'pending',
  mapped_skill_id uuid REFERENCES public.skills (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT skill_suggestions_source_check CHECK (source IN ('user', 'bot', 'import')),
  CONSTRAINT skill_suggestions_occurrences_check CHECK (occurrences >= 1),
  CONSTRAINT skill_suggestions_normalized_check CHECK (char_length(normalized) >= 1),
  CONSTRAINT skill_suggestions_raw_text_check CHECK (char_length(raw_text) BETWEEN 1 AND 500)
);

CREATE INDEX skill_suggestions_mapped_skill_id_idx
  ON public.skill_suggestions (mapped_skill_id);

-- BEGIN skill seed
${renderSkillSeedSql().trim()}
-- END skill seed

SELECT public.enable_rls_deny_all('public.skills');
SELECT public.enable_rls_deny_all('public.skills_aliases');
SELECT public.enable_rls_deny_all('public.skill_suggestions');
`;
}
