/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Link } from '@tanstack/react-router'
import { Fragment, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { HtmlContent } from '@/components/html-content'
import { useStatus } from '@/hooks/use-status'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

interface FooterLink {
  text: string
  href: string
}

interface FooterColumnProps {
  title: string
  links: FooterLink[]
}

interface FooterProps {
  logo?: string
  name?: string
  columns?: FooterColumnProps[]
  copyright?: string
  className?: string
  /** Extra classes for the inner content container (width, padding). */
  contentClassName?: string
  /**
   * 'columns' (default) puts the brand and any link columns above a
   * copyright row; 'row' puts the brand on the left and the copyright on the
   * right in one line. Link columns (demo site mode) always use 'columns'.
   */
  layout?: 'columns' | 'row'
  /**
   * Shows the upstream project attribution. Defaults to true; the modern home
   * page turns it off under the fork owner's commercial license.
   */
  showProjectAttribution?: boolean
}

const NEW_API_FOOTER_ATTRIBUTION_KEY = [
  'footer',
  'new' + 'api',
  'projectAttributionSuffix',
].join('.')

function FooterLinkItem(props: { link: FooterLink }) {
  const { t } = useTranslation()
  const isExternal = props.link.href.startsWith('http')
  const label = t(props.link.text)

  if (isExternal) {
    return (
      <a
        href={props.link.href}
        target='_blank'
        rel='noopener noreferrer'
        className='text-muted-foreground hover:text-foreground text-sm transition-colors duration-200'
      >
        {label}
      </a>
    )
  }

  return (
    <Link
      to={props.link.href}
      className='text-muted-foreground hover:text-foreground text-sm transition-colors duration-200'
    >
      {label}
    </Link>
  )
}

function BrandLink(props: { logo: string; name: string }) {
  return (
    <Link to='/' className='group flex items-center gap-2.5'>
      <img
        src={props.logo}
        alt={props.name}
        className='size-7 rounded-lg object-contain'
      />
      <span className='text-sm font-semibold tracking-tight'>{props.name}</span>
    </Link>
  )
}

// Renders User Agreement / Privacy Policy links inline with the parent's
// copyright row when either is configured in System Settings → Site. Emits
// fragmented siblings so the parent flex container's gap controls spacing.
function LegalLinks(props: { leadingSeparator?: boolean }) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const items: { key: string; label: string; href: string }[] = []
  if (status?.user_agreement_enabled) {
    items.push({
      key: 'user-agreement',
      label: t('User Agreement'),
      href: '/user-agreement',
    })
  }
  if (status?.privacy_policy_enabled) {
    items.push({
      key: 'privacy-policy',
      label: t('Privacy Policy'),
      href: '/privacy-policy',
    })
  }
  if (items.length === 0) {
    return null
  }
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={item.key}>
          {(props.leadingSeparator || index > 0) && (
            <span aria-hidden='true' className='text-muted-foreground/30'>
              ·
            </span>
          )}
          <Link
            to={item.href}
            className='hover:text-foreground transition-colors duration-200'
          >
            {item.label}
          </Link>
        </Fragment>
      ))}
    </>
  )
}

// inline=true returns just the inner span for composition in a parent flex
// row. inline=false wraps in a centered/right-aligned div (default).
function ProjectAttribution(props: { currentYear: number; inline?: boolean }) {
  const { t } = useTranslation()
  const content = (
    <span className='text-muted-foreground/45'>
      &copy; {props.currentYear}{' '}
      <a
        href='https://github.com/QuantumNous/new-api'
        target='_blank'
        rel='noopener noreferrer'
        className='text-foreground/70 hover:text-foreground font-medium transition-colors'
      >
        {t('New API')}
      </a>
      . {t(NEW_API_FOOTER_ATTRIBUTION_KEY)}
    </span>
  )
  if (props.inline) {
    return content
  }
  return (
    <div className='text-muted-foreground/45 text-center text-xs sm:text-right'>
      {content}
    </div>
  )
}

export function Footer(props: FooterProps) {
  const { t } = useTranslation()
  const {
    systemName,
    logo: systemLogo,
    footerHtml,
    demoSiteEnabled,
  } = useSystemConfig()

  const displayLogo = systemLogo || props.logo || '/logo.png'
  const displayName = systemName || props.name || 'New API'
  const isDemoSiteMode = Boolean(demoSiteEnabled)
  const currentYear = new Date().getFullYear()
  const showProjectAttribution = props.showProjectAttribution ?? true

  const fallbackColumns = useMemo<FooterColumnProps[]>(
    () => [
      {
        title: t('footer.columns.about.title'),
        links: [
          {
            text: t('footer.columns.about.links.aboutProject'),
            href: 'https://docs.newapi.pro/wiki/project-introduction/',
          },
          {
            text: t('footer.columns.about.links.contact'),
            href: 'https://docs.newapi.pro/support/community-interaction/',
          },
          {
            text: t('footer.columns.about.links.features'),
            href: 'https://docs.newapi.pro/wiki/features-introduction/',
          },
        ],
      },
      {
        title: t('footer.columns.docs.title'),
        links: [
          {
            text: t('footer.columns.docs.links.quickStart'),
            href: 'https://docs.newapi.pro/getting-started/',
          },
          {
            text: t('footer.columns.docs.links.installation'),
            href: 'https://docs.newapi.pro/installation/',
          },
          {
            text: t('footer.columns.docs.links.apiDocs'),
            href: 'https://docs.newapi.pro/api/',
          },
        ],
      },
      {
        title: t('footer.columns.related.title'),
        links: [
          {
            text: t('footer.columns.related.links.oneApi'),
            href: 'https://github.com/songquanpeng/one-api',
          },
          {
            text: t('footer.columns.related.links.midjourney'),
            href: 'https://github.com/novicezk/midjourney-proxy',
          },
          {
            text: t('footer.columns.related.links.newApiKeyTool'),
            href: 'https://github.com/Calcium-Ion/new-api-key-tool',
          },
        ],
      },
    ],
    [t]
  )

  const displayColumns = props.columns ?? fallbackColumns
  const oneRow = props.layout === 'row' && !isDemoSiteMode

  if (footerHtml) {
    return (
      <footer
        className={cn(
          'border-border/40 relative z-10 border-t',
          props.className
        )}
      >
        <div
          className={cn(
            'mx-auto w-full max-w-6xl px-6 py-5',
            props.contentClassName
          )}
        >
          <div className='bg-muted/20 border-border/50 flex flex-col items-center justify-between gap-4 rounded-2xl border px-4 py-4 backdrop-blur-sm sm:flex-row sm:px-5'>
            <HtmlContent
              variant='embedded'
              content={footerHtml}
              className='custom-footer text-muted-foreground min-w-0 text-center text-sm sm:text-left'
            />
            <div className='border-border/60 text-muted-foreground/45 flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t pt-4 text-xs empty:hidden sm:w-auto sm:justify-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5'>
              <LegalLinks />
              {showProjectAttribution && (
                <ProjectAttribution currentYear={currentYear} inline />
              )}
            </div>
          </div>
        </div>
      </footer>
    )
  }

  return (
    <footer className={cn('relative z-10', props.className)}>
      <div aria-hidden='true' className='brand-rule' />
      <div
        aria-hidden='true'
        data-slot='footer-glow'
        className='pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-[radial-gradient(60%_100%_at_50%_100%,color-mix(in_oklch,var(--brand-c)_8%,transparent),transparent)]'
      />
      <div
        className={cn(
          'mx-auto max-w-6xl px-6',
          oneRow ? 'py-6 md:py-8' : 'py-12 md:py-16',
          props.contentClassName
        )}
      >
        {oneRow ? (
          <div className='flex flex-col items-center justify-between gap-x-6 gap-y-3 sm:flex-row'>
            <BrandLink logo={displayLogo} name={displayName} />
            <div className='text-muted-foreground flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:justify-end'>
              <span>
                &copy; {currentYear} {displayName}.{' '}
                {props.copyright ?? t('footer.defaultCopyright')}
              </span>
              <LegalLinks leadingSeparator />
              {showProjectAttribution && (
                <>
                  <span aria-hidden='true' className='text-muted-foreground/30'>
                    ·
                  </span>
                  <ProjectAttribution currentYear={currentYear} inline />
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className='flex flex-col justify-between gap-10 md:flex-row md:gap-16'>
              {/* Brand column */}
              <div className='shrink-0'>
                <BrandLink logo={displayLogo} name={displayName} />
                <p className='text-muted-foreground mt-3 max-w-[200px] text-xs leading-relaxed'>
                  {t('Powerful API Management Platform')}
                </p>
              </div>

              {/* Links columns */}
              {isDemoSiteMode && (
                <div className='grid grid-cols-3 gap-8 md:gap-16'>
                  {displayColumns.map((column) => (
                    <div key={column.title}>
                      <p className='brand-eyebrow mb-3'>{t(column.title)}</p>
                      <ul className='space-y-2.5'>
                        {column.links.map((link) => (
                          <li key={link.href}>
                            <FooterLinkItem link={link} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Copyright + optional legal links inline on the left, project
                attribution on the right; wraps on narrow screens. */}
            <div className='border-hairline mt-12 flex flex-col items-center justify-between gap-x-3 gap-y-2 border-t pt-6 sm:flex-row'>
              <div className='text-muted-foreground flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:justify-start'>
                <span>
                  &copy; {currentYear} {displayName}.{' '}
                  {props.copyright ?? t('footer.defaultCopyright')}
                </span>
                <LegalLinks leadingSeparator />
              </div>
              {showProjectAttribution && (
                <ProjectAttribution currentYear={currentYear} />
              )}
            </div>
          </>
        )}
      </div>
    </footer>
  )
}
