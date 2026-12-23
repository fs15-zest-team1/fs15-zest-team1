import { graphql } from '@/gql';

// 화면 연결 때 쓸 일정 변경 연산. 입력 타입도 여기서 생성된다.
export const CreateScheduleMutation = graphql(`
  mutation CreateSchedule($applicationId: ID!, $input: CreateScheduleInput!) {
    createSchedule(applicationId: $applicationId, input: $input) {
      id
    }
  }
`);

export const UpdateScheduleMutation = graphql(`
  mutation UpdateSchedule($id: ID!, $input: UpdateScheduleInput!) {
    updateSchedule(id: $id, input: $input) {
      id
    }
  }
`);
