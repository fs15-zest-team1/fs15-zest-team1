import { StateMessage, type StateMessageProps } from './state-message';

export type EmptyStateProps = StateMessageProps;

export function EmptyState(props: EmptyStateProps) {
  return <StateMessage {...props} />;
}
