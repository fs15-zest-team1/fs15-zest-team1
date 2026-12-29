import { graphql } from '@/gql';

export const JobViewer = graphql(`
  query JobViewer {
    me {
      role
    }
  }
`);

export const ExtractJobUrl = graphql(`
  mutation ExtractJobUrl($url: String!) {
    extractJobPostingUrl(url: $url) {
      url
      extractedText
      characterCount
      isDuplicateUrl
      existingApplicationId
    }
  }
`);

export const ParseJob = graphql(`
  mutation ParseJob($rawContent: String!, $sourceUrl: String) {
    parseJobPosting(rawContent: $rawContent, sourceUrl: $sourceUrl) {
      draft {
        companyName
        positionTitle
        roleCategory
        requiredSkills
        mainTasks
        qualifications
        preferredQualifications
        deadlineAt
      }
      isDuplicateUrl
      existingApplicationId
      remainingAiQuota
    }
  }
`);

export const CreateJob = graphql(`
  mutation CreateJob($input: CreateJobPostingInput!) {
    createJobPosting(input: $input) {
      id
    }
  }
`);

export const GetJob = graphql(`
  query GetJob($appId: ID!) {
    application(id: $appId) {
      id
      isClosed
      jobPosting {
        id
        companyName
        positionTitle
        roleCategory
        sourceUrl
        rawContent
        requiredSkills
        mainTasks
        qualifications
        preferredQualifications
        deadlineAt
      }
    }
  }
`);

export const DeleteJob = graphql(`
  mutation DeleteJob($id: ID!) {
    deleteJobPosting(id: $id)
  }
`);

export const UpdateJob = graphql(`
  mutation UpdateJob($id: ID!, $input: UpdateJobPostingInput!) {
    updateJobPosting(id: $id, input: $input) {
      id
    }
  }
`);
