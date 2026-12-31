import { graphql } from '@/gql';

export const CertificationFieldsFragment = graphql(`
  fragment CertificationFields on Certification {
    id
    name
    issuer
    scoreOrGrade
    acquiredAt
    expiresAt
    daysUntilExpiry
    isExpiringSoon
  }
`);
