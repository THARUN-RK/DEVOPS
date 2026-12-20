import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bookmark,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAuth } from './AuthContext'

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout, savedIds } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  const handleLogout = () => {
    logout()
    setOpen(false)
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span>
              Scholar<span className="text-blue-600">Connect</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/scholarships" className={navLinkClass}>
              Scholarships
            </NavLink>
            <NavLink to="/eligibility" className={navLinkClass}>
              Eligibility
            </NavLink>
            <NavLink to="/deadlines" className={navLinkClass}>
              Deadlines
            </NavLink>
            {user && (
              <>
                <NavLink to="/saved" className={navLinkClass}>
                  Saved
                  {savedIds.size > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                      {savedIds.size}
                    </span>
                  )}
                </NavLink>
                <NavLink to="/applications" className={navLinkClass}>
                  Applications
                </NavLink>
              </>
            )}
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Admin
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
            <div className="flex flex-col gap-1">
              {[
                { to: '/', label: 'Home' },
                { to: '/scholarships', label: 'Scholarships' },
                { to: '/eligibility', label: 'Eligibility Checker' },
                { to: '/deadlines', label: 'Upcoming Deadlines' },
                ...(user
                  ? [
                      { to: '/dashboard', label: 'Student Dashboard' },
                      { to: '/saved', label: 'Saved Scholarships' },
                      { to: '/applications', label: 'Application Tracker' },
                    ]
                  : []),
                ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin Dashboard' }] : []),
                { to: '/about', label: 'About' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                {user ? (
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-4 w-4" /> Sign out ({user.full_name.split(' ')[0]})
                  </button>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-slate-800 bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-lg font-extrabold text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                <GraduationCap className="h-5 w-5" />
              </span>
              <span>
                Scholar<span className="text-blue-400">Connect</span>
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              A full-stack, DevOps-powered scholarship discovery, eligibility checking, and
              application tracking platform built with React, TypeScript, FastAPI, PostgreSQL,
              Docker, Render, and GitHub Actions.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs text-slate-300">
              Demo records are clearly marked DEMO DATA. Always verify on official provider portals.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-white uppercase">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/scholarships" className="hover:text-white">
                  Explore Scholarships
                </Link>
              </li>
              <li>
                <Link to="/eligibility" className="hover:text-white">
                  Eligibility Checker
                </Link>
              </li>
              <li>
                <Link to="/deadlines" className="inline-flex items-center gap-1.5 hover:text-white">
                  <CalendarClock className="h-3.5 w-3.5" /> Upcoming Deadlines
                </Link>
              </li>
              <li>
                <Link to="/saved" className="inline-flex items-center gap-1.5 hover:text-white">
                  <Bookmark className="h-3.5 w-3.5" /> Saved Shortlist
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-white uppercase">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/dashboard" className="hover:text-white">
                  Student Dashboard
                </Link>
              </li>
              <li>
                <Link to="/applications" className="inline-flex items-center gap-1.5 hover:text-white">
                  <ClipboardList className="h-3.5 w-3.5" /> Application Tracker
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white">
                  Admin Console
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white">
                  About & Architecture
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} ScholarConnect · THARUN-RK/DEVOPS
        </div>
      </footer>
    </div>
  )
}
