import { useFragment as readFragment } from '@/gql/fragment-masking';
import type { ExperienceFieldsFragment } from '@/gql/graphql';
import {
  ExperienceFieldsFragment as ExperienceFieldsDoc,
  TagFieldsFragment,
} from '@/features/experience/fragments';
import { parseSkills } from './format';
import type { Experience, ExperienceDraft, ExperienceTag } from './types';

function asDate(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function readTag(
  tag: ExperienceFieldsFragment['tags'][number]['tag'],
): ExperienceTag {
  const fields = readFragment(TagFieldsFragment, tag);
  return {
    id: fields.id,
    name: fields.name,
    axis: fields.axis,
    isActive: fields.isActive,
  };
}

export function readExperience(value: {
  ' $fragmentRefs'?: { ExperienceFieldsFragment: ExperienceFieldsFragment };
}): Experience {
  const fields = readFragment(ExperienceFieldsDoc, value);
  const tags = fields.tags.map((mapping) => readTag(mapping.tag));
  return {
    id: fields.id,
    title: fields.title,
    roleTitle: fields.roleTitle ?? '',
    periodStart: asDate(fields.periodStart),
    periodEnd: asDate(fields.periodEnd),
    isOngoing: fields.isOngoing,
    toolsAndSkills: fields.toolsAndSkills,
    situation: fields.situation,
    task: fields.task,
    action: fields.action,
    result: fields.result,
    sourceType: fields.sourceType,
    sourceUrl: fields.sourceUrl,
    tagIds: tags.map((tag) => tag.id),
    aiSuggestedTagIds: fields.tags
      .filter((mapping) => mapping.isAiSuggested)
      .map((mapping) => readTag(mapping.tag).id),
    citedCoverLetterCount: fields.citedCoverLetterCount,
    tags,
  };
}

export function experienceToDraft(experience: Experience): ExperienceDraft {
  return {
    title: experience.title,
    roleTitle: experience.roleTitle,
    periodStart: experience.periodStart,
    periodEnd: experience.periodEnd,
    isOngoing: experience.isOngoing,
    toolsAndSkillsText: experience.toolsAndSkills.join(', '),
    situation: experience.situation,
    task: experience.task,
    action: experience.action,
    result: experience.result,
    sourceType: experience.sourceType,
    sourceUrl: experience.sourceUrl,
    tagIds: [...experience.tagIds],
    aiSuggestedTagIds: [...experience.aiSuggestedTagIds],
    githubDuplicate: false,
    extractionToken: null,
    githubAuthor: null,
    isVerifiedOwner: false,
    analyzedPrCount: null,
    analyzedIssueCount: null,
    existingExperienceId: null,
  };
}

export function draftToWriteInput(draft: ExperienceDraft) {
  return {
    title: draft.title.trim(),
    roleTitle: draft.roleTitle.trim() || null,
    periodStart: draft.periodStart,
    periodEnd: draft.isOngoing ? null : draft.periodEnd,
    isOngoing: draft.isOngoing,
    toolsAndSkills: parseSkills(draft.toolsAndSkillsText),
    situation: draft.situation.trim(),
    task: draft.task.trim(),
    action: draft.action.trim(),
    result: draft.result.trim(),
    sourceUrl: draft.sourceUrl?.trim() || null,
    tags: draft.tagIds.map((tagId) => ({
      tagId,
      isAiSuggested: draft.aiSuggestedTagIds.includes(tagId),
    })),
  };
}

export function draftToSuggestInput(draft: ExperienceDraft) {
  return {
    title: draft.title.trim(),
    roleTitle: draft.roleTitle.trim() || null,
    toolsAndSkills: parseSkills(draft.toolsAndSkillsText),
    situation: draft.situation.trim(),
    task: draft.task.trim(),
    action: draft.action.trim(),
    result: draft.result.trim(),
  };
}
