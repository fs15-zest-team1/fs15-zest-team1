import { graphql } from '@/gql';

export const ExperiencesQuery = graphql(`
  query Experiences($filter: ExperienceFilterInput) {
    experiences(filter: $filter) {
      ...ExperienceFields
    }
  }
`);

export const ExperienceQuery = graphql(`
  query Experience($id: ID!) {
    experience(id: $id) {
      ...ExperienceFields
    }
  }
`);

export const TagsQuery = graphql(`
  query Tags($onlyActive: Boolean) {
    tags(onlyActive: $onlyActive) {
      ...TagFields
    }
  }
`);
