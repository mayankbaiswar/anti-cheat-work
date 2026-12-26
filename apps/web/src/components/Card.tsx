import React from 'react';

export interface CardProps {
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  headerRight,
  className = '',
  children,
}) => {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || subtitle || headerRight) && (
        <header className="card-header">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          {headerRight && <div>{headerRight}</div>}
        </header>
      )}
      {children}
    </section>
  );
};
