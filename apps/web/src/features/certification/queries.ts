import { graphql } from '@/gql';

export const CertificationsQuery = graphql(`
  query Certifications {
    certifications {
      ...CertificationFields
    }
  }
`);
