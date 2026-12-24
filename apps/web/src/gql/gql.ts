/* eslint-disable */
import * as types from './graphql';
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n": typeof types.ApplicationCardFragmentDoc,
    "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    dDay\n    isCompleted\n  }\n": typeof types.CalendarScheduleFragmentDoc,
    "\n  query Applications {\n    applications {\n      ...ApplicationCard\n    }\n  }\n": typeof types.ApplicationsDocument,
    "\n  query CalendarSchedules {\n    applications {\n      isClosed\n      schedules {\n        ...CalendarSchedule\n      }\n    }\n  }\n": typeof types.CalendarSchedulesDocument,
    "\n  query Health {\n    health\n  }\n": typeof types.HealthDocument,
};
const documents: Documents = {
    "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n": types.ApplicationCardFragmentDoc,
    "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    dDay\n    isCompleted\n  }\n": types.CalendarScheduleFragmentDoc,
    "\n  query Applications {\n    applications {\n      ...ApplicationCard\n    }\n  }\n": types.ApplicationsDocument,
    "\n  query CalendarSchedules {\n    applications {\n      isClosed\n      schedules {\n        ...CalendarSchedule\n      }\n    }\n  }\n": types.CalendarSchedulesDocument,
    "\n  query Health {\n    health\n  }\n": types.HealthDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n"): (typeof documents)["\n  fragment ApplicationCard on Application {\n    id\n    currentStatus\n    appliedAt\n    closedAt\n    schedules {\n      id\n      title\n      scheduledAt\n      isCompleted\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    dDay\n    isCompleted\n  }\n"): (typeof documents)["\n  fragment CalendarSchedule on ApplicationSchedule {\n    id\n    applicationId\n    companyName\n    title\n    scheduledAt\n    dDay\n    isCompleted\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Applications {\n    applications {\n      ...ApplicationCard\n    }\n  }\n"): (typeof documents)["\n  query Applications {\n    applications {\n      ...ApplicationCard\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CalendarSchedules {\n    applications {\n      isClosed\n      schedules {\n        ...CalendarSchedule\n      }\n    }\n  }\n"): (typeof documents)["\n  query CalendarSchedules {\n    applications {\n      isClosed\n      schedules {\n        ...CalendarSchedule\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Health {\n    health\n  }\n"): (typeof documents)["\n  query Health {\n    health\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;