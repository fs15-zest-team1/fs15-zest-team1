import { graphql } from '@/gql';

export const PublicCardFields = graphql(`
  fragment PublicCardFields on PublicJobPosting {
    id
    title
    companyName
    roleCategory
    employmentType
    location
    deadlineAt
  }
`);

export const PublicJobs = graphql(`
  query PublicJobs($filter: PublicJobPostingFilterInput!) {
    publicJobPostings(filter: $filter) {
      items {
        ...PublicCardFields
      }
      nextCursor
      hasNextPage
    }
  }
`);

export const ImportPublicJob = graphql(`
  mutation ImportPublicJob($id: ID!) {
    importPublicJobPosting(externalJobId: $id) {
      id
    }
  }
`);

export const PublicJobDetail = graphql(`
  query PublicJobDetail($id: ID!) {
    publicJobPosting(id: $id) {
      ...PublicCardFields
      originalUrl
      summaryText
      importedApplicationId
    }
  }
`);
