import { graphql } from '@/gql';

export const CreateExperienceMutation = graphql(`
  mutation CreateExperience(
    $input: CreateExperienceInput!
    $extractionToken: String
  ) {
    createExperience(input: $input, extractionToken: $extractionToken) {
      id
    }
  }
`);

export const ExtractGithubExperienceMutation = graphql(`
  mutation ExtractGithubExperience($input: ExtractGithubExperienceInput!) {
    extractGithubExperience(input: $input) {
      extractionToken
      isDuplicateRepo
      existingExperienceId
      remainingAiQuota
      sourceUrl
      sourceMetadata {
        githubAuthor
        isVerifiedOwner
        analyzedPrCount
        analyzedIssueCount
      }
      suggestedTags {
        ...TagFields
      }
      draft {
        title
        roleTitle
        toolsAndSkills
        situation
        task
        action
        result
      }
    }
  }
`);

export const ChatStarInterviewMutation = graphql(`
  mutation ChatStarInterview($input: StarInterviewChatInput!) {
    chatStarInterview(input: $input) {
      isComplete
      nextQuestion
      missingElements
      extractionToken
      remainingAiQuota
      suggestedTags {
        ...TagFields
      }
      draft {
        title
        roleTitle
        toolsAndSkills
        situation
        task
        action
        result
      }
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
