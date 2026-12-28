import { graphql } from '@/gql';

export const TagFieldsFragment = graphql(`
  fragment TagFields on Tag {
    id
    name
    axis
    isActive
    description
    displayOrder
    targetCategory
  }
`);

export const ExperienceFieldsFragment = graphql(`
  fragment ExperienceFields on Experience {
    id
    title
    roleTitle
    periodStart
    periodEnd
    isOngoing
    toolsAndSkills
    situation
    task
    action
    result
    sourceType
    sourceUrl
    citedCoverLetterCount
    tags {
      isAiSuggested
      tag {
        ...TagFields
      }
    }
  }
`);
