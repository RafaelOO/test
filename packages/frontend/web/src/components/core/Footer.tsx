import React from 'react';
import './Layout.styles.css';

export interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface FooterSection {
  title: string;
  links: FooterLink[];
}

export interface FooterProps {
  sections?: FooterSection[];
  copyright?: string;
  logo?: React.ReactNode;
  socialLinks?: FooterLink[];
  className?: string;
  'data-testid'?: string;
  variant?: 'simple' | 'detailed';
}

export const Footer: React.FC<FooterProps> = ({
  sections = [],
  copyright,
  logo,
  socialLinks = [],
  className = '',
  'data-testid': testId,
  variant = 'simple',
}) => {
  const footerClasses = [
    'footer',
    `footer--${variant}`,
    className
  ].filter(Boolean).join(' ');

  const renderLink = (link: FooterLink, index: number) => (
    <a
      key={index}
      href={link.href}
      className="footer__link"
      target={link.external ? '_blank' : undefined}
      rel={link.external ? 'noopener noreferrer' : undefined}
    >
      {link.label}
      {link.external && (
        <svg
          className="footer__external-icon"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-label="External link"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
          />
        </svg>
      )}
    </a>
  );

  if (variant === 'simple') {
    return (
      <footer 
        className={footerClasses}
        role="contentinfo"
        data-testid={testId}
      >
        <div className="footer__container">
          <div className="footer__simple-content">
            {logo && (
              <div 
                className="footer__logo"
                data-testid={testId ? `${testId}-logo` : undefined}
              >
                {logo}
              </div>
            )}
            
            {copyright && (
              <p 
                className="footer__copyright"
                data-testid={testId ? `${testId}-copyright` : undefined}
              >
                {copyright}
              </p>
            )}
            
            {socialLinks.length > 0 && (
              <div 
                className="footer__social"
                data-testid={testId ? `${testId}-social` : undefined}
              >
                {socialLinks.map((link, index) => renderLink(link, index))}
              </div>
            )}
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer 
      className={footerClasses}
      role="contentinfo"
      data-testid={testId}
    >
      <div className="footer__container">
        {sections.length > 0 && (
          <div 
            className="footer__sections"
            data-testid={testId ? `${testId}-sections` : undefined}
          >
            {sections.map((section, sectionIndex) => (
              <div key={sectionIndex} className="footer__section">
                <h3 className="footer__section-title">{section.title}</h3>
                <ul className="footer__section-links">
                  {section.links.map((link, linkIndex) => (
                    <li key={linkIndex} className="footer__section-link-item">
                      {renderLink(link, linkIndex)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <div className="footer__bottom">
          {logo && (
            <div 
              className="footer__logo"
              data-testid={testId ? `${testId}-logo` : undefined}
            >
              {logo}
            </div>
          )}
          
          <div className="footer__bottom-content">
            {copyright && (
              <p 
                className="footer__copyright"
                data-testid={testId ? `${testId}-copyright` : undefined}
              >
                {copyright}
              </p>
            )}
            
            {socialLinks.length > 0 && (
              <div 
                className="footer__social"
                data-testid={testId ? `${testId}-social` : undefined}
              >
                {socialLinks.map((link, index) => renderLink(link, index))}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;