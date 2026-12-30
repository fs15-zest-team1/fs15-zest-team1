import { graphql } from '@/gql';

export const CoverLetterFieldsFragment = graphql(`
  fragment CoverLetterFields on CoverLetter {
    id
    questionOrder
    questionText
    charLimit
    includeSpaces
    content
  }
`);

export const CoverLettersQuery = graphql(`
  query CoverLetters($applicationId: ID!) {
    application(id: $applicationId) {
      id
      isClosed
      jobPosting {
        id
        companyName
        positionTitle
      }
    }
    coverLetters(applicationId: $applicationId) {
      id
      ...CoverLetterFields
    }
  }
`);
