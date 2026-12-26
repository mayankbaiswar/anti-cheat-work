import React from 'react';

export type BadgeTone =
  | 'neutral'
  | 'clear'
  | 'low'
  | 'elevated'
  | 'high'
  | 'critical'
  | 'accent'
  | 'pro'
  | 'enterprise';

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', children }) => {
  return <span className={`badge badge-${tone}`}>{children}</span>;
};
