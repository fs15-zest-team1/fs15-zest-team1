import { graphql } from '@/gql';

export const CreateCoverLetterMutation = graphql(`
  mutation CreateCoverLetter(
    $applicationId: ID!
    $input: CreateCoverLetterInput!
  ) {
    createCoverLetter(applicationId: $applicationId, input: $input) {
      id
      ...CoverLetterFields
    }
  }
`);

export const UpdateCoverLetterMutation = graphql(`
  mutation UpdateCoverLetter($id: ID!, $input: UpdateCoverLetterInput!) {
    updateCoverLetter(id: $id, input: $input) {
      id
      ...CoverLetterFields
    }
  }
`);

export const DeleteCoverLetterMutation = graphql(`
  mutation DeleteCoverLetter($id: ID!) {
    deleteCoverLetter(id: $id)
  }
`);
