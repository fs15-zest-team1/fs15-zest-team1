import { CircleAlert } from 'lucide-react';
import { StateMessage, type StateMessageProps } from './state-message';

export type ErrorStateProps = StateMessageProps;

export function ErrorState({
  icon = <CircleAlert />,
  ...props
}: ErrorStateProps) {
  return <StateMessage {...props} icon={icon} error />;
}
