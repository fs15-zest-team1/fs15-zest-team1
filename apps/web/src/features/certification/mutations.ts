import { graphql } from '@/gql';

export const CreateCertificationMutation = graphql(`
  mutation CreateCertification($input: CreateCertificationInput!) {
    createCertification(input: $input) {
      ...CertificationFields
    }
  }
`);

export const UpdateCertificationMutation = graphql(`
  mutation UpdateCertification($id: ID!, $input: UpdateCertificationInput!) {
    updateCertification(id: $id, input: $input) {
      ...CertificationFields
    }
  }
`);

export const DeleteCertificationMutation = graphql(`
  mutation DeleteCertification($id: ID!) {
    deleteCertification(id: $id)
  }
`);
