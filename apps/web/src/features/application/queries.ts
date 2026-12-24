import { graphql } from '@/gql';

export const ApplicationsQuery = graphql(`
  query Applications {
    applications {
      ...ApplicationCard
    }
  }
`);
