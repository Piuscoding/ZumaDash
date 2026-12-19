import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandLogo, useBranding } from '../context/BrandingContext';
import { useI18n } from '../context/I18nContext';
import HamburgerButton from './HamburgerButton';
import MobileMenu from './MobileMenu';

const AdminNavbar = () => {
  const { user, logout } = useAuth();
  const { platformName } = useBranding();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user?.role === 'admin';
  const mp = user?.managerPermissions || {};
  const navOk = (key) => isAdmin || mp[key] === true;

  const mobileLinks = [
    { to: '/admin', label: t('nav.dashboard') },
    navOk('createCustomer') && { to: '/admin/create-customer', label: 'Register' },
    navOk('bookForCustomer') && { to: '/admin/book', label: 'Book' },
    navOk('applications') && { to: '/admin/applications', label: 'Applications' },
    navOk('grouping') && { to: '/admin/grouping', label: 'Grouping' },
    navOk('cancelDispute') && { to: '/admin/cancel-dispute', label: 'Cancel' },
    navOk('credits') && { to: '/admin/credits', label: 'Credits' },
    { to: '/support', label: t('nav.support') },
    { to: '/notifications', label: t('nav.notifications') },
    { label: t('nav.logout'), onClick: logout },
  ].filter(Boolean);

  return (
    <nav className="sticky top-0 z-[200] bg-secondary text-white shadow-md">
      <div className="container flex items-center justify-between min-h-[64px] gap-3">
        <Link to="/admin" className="flex items-center gap-2.5 font-extrabold text-lg text-white shrink-0">
          <BrandLogo size={44} />
          <span className="truncate max-w-[120px] sm:max-w-[180px]">{platformName} Admin</span>
        </Link>

        <div className="hidden lg:flex items-center gap-2.5 text-sm font-medium flex-wrap justify-end">
          {navOk('createCustomer') && (
            <Link to="/admin/create-customer" className="text-white/90 hover:text-white" title="Register customer">
              Register
            </Link>
          )}
          {navOk('bookForCustomer') && (
            <Link to="/admin/book" className="text-white/90 hover:text-white" title="Book for customer">
              Book
            </Link>
          )}
          {navOk('applications') && (
            <Link to="/admin/applications" className="text-white/90 hover:text-white" title="Rider / merchant application">
              Apply
            </Link>
          )}
          {navOk('grouping') && (
            <Link to="/admin/grouping" className="text-white/90 hover:text-white" title="Grouping & AI">
              Grouping
            </Link>
          )}
          {navOk('cancelDispute') && (
            <Link to="/admin/cancel-dispute" className="text-white/90 hover:text-white" title="Cancel & Dispute">
              Cancel
            </Link>
          )}
          {navOk('credits') && (
            <Link to="/admin/credits" className="text-white/90 hover:text-white" title="Credits">
              Credits
            </Link>
          )}
          <span className="text-white/50">|</span>
          <span className="text-white/70 text-xs truncate max-w-[100px]">{user?.name}</span>
          <button type="button" onClick={logout} className="text-white/80 hover:text-white text-sm font-medium bg-transparent">
            {t('nav.logout')}
          </button>
        </div>

        <div className="flex lg:hidden items-center">
          <HamburgerButton open={menuOpen} onClick={() => setMenuOpen((o) => !o)} />
        </div>
      </div>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} links={mobileLinks} variant="admin" />
    </nav>
  );
};

export default AdminNavbar;
