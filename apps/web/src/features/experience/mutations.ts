import { graphql } from '@/gql';

export const CreateExperienceMutation = graphql(`
  mutation CreateExperience($input: CreateExperienceInput!) {
    createExperience(input: $input) {
      id
    }
  }
`);

export const UpdateExperienceMutation = graphql(`
  mutation UpdateExperience($id: ID!, $input: UpdateExperienceInput!) {
    updateExperience(id: $id, input: $input) {
      id
    }
  }
`);

export const DeleteExperienceMutation = graphql(`
  mutation DeleteExperience($id: ID!) {
    deleteExperience(id: $id)
  }
`);

export const SuggestExperienceTagsMutation = graphql(`
  mutation SuggestExperienceTags($input: SuggestExperienceTagsInput!) {
    suggestExperienceTags(input: $input) {
      remainingAiQuota
      suggestedTags {
        ...TagFields
      }
    }
  }
`);
