import {
  // Beauty & Personal Care
  Scissors, Sparkles, Heart, Star, Crown, Gem, Flower2, Sun,
  // Booking & Scheduling
  Calendar, CalendarCheck, Clock, Timer, AlarmClock,
  // Payment & Money
  CreditCard, DollarSign, Wallet, Banknote, ShieldCheck, BadgeDollarSign,
  // Devices & Platform
  Smartphone, Monitor, Laptop, Tablet,
  // People & Social
  Users, UserCheck, UserPlus, HandHeart, MessageCircle, MessageSquare,
  // Navigation & Search
  Search, MapPin, Compass, Navigation, Globe,
  // Quality & Trust
  Award, Trophy, ThumbsUp, BadgeCheck, Shield,
  // Business & Growth
  TrendingUp, BarChart3, Target, Briefcase, Store, LineChart,
  // Communication
  Phone, Mail, Send, Bell, BellRing,
  // Media & Content
  Camera, Image, Video, Palette,
  // Settings & Features
  Settings, Zap, Lock, Unlock, Eye, CheckCircle,
  // Layout & Design
  Layout, LayoutDashboard, Grid3X3, Layers,
  // Misc useful
  ArrowRight, Check, Menu, Home, Bookmark, BookmarkCheck,
  Brush, Paintbrush, SprayCan,
} from 'lucide-react';
import type { LucideProps } from 'lucide-react';

export interface IconOption {
  name: string;
  component: React.ComponentType<LucideProps>;
}

export const ICON_OPTIONS: IconOption[] = [
  // Beauty & Personal Care
  { name: 'scissors', component: Scissors },
  { name: 'sparkles', component: Sparkles },
  { name: 'heart', component: Heart },
  { name: 'star', component: Star },
  { name: 'crown', component: Crown },
  { name: 'gem', component: Gem },
  { name: 'flower', component: Flower2 },
  { name: 'sun', component: Sun },
  { name: 'brush', component: Brush },
  { name: 'paintbrush', component: Paintbrush },
  { name: 'spray', component: SprayCan },

  // Booking & Scheduling
  { name: 'calendar', component: Calendar },
  { name: 'calendar-check', component: CalendarCheck },
  { name: 'clock', component: Clock },
  { name: 'timer', component: Timer },
  { name: 'alarm', component: AlarmClock },

  // Payment & Money
  { name: 'credit-card', component: CreditCard },
  { name: 'dollar', component: DollarSign },
  { name: 'wallet', component: Wallet },
  { name: 'banknote', component: Banknote },
  { name: 'shield-check', component: ShieldCheck },
  { name: 'badge-dollar', component: BadgeDollarSign },

  // Devices & Platform
  { name: 'smartphone', component: Smartphone },
  { name: 'monitor', component: Monitor },
  { name: 'laptop', component: Laptop },
  { name: 'tablet', component: Tablet },

  // People & Social
  { name: 'users', component: Users },
  { name: 'user-check', component: UserCheck },
  { name: 'user-plus', component: UserPlus },
  { name: 'hand-heart', component: HandHeart },
  { name: 'message-circle', component: MessageCircle },
  { name: 'message-square', component: MessageSquare },

  // Navigation & Search
  { name: 'search', component: Search },
  { name: 'map-pin', component: MapPin },
  { name: 'compass', component: Compass },
  { name: 'navigation', component: Navigation },
  { name: 'globe', component: Globe },

  // Quality & Trust
  { name: 'award', component: Award },
  { name: 'trophy', component: Trophy },
  { name: 'thumbs-up', component: ThumbsUp },
  { name: 'badge-check', component: BadgeCheck },
  { name: 'shield', component: Shield },

  // Business & Growth
  { name: 'trending-up', component: TrendingUp },
  { name: 'bar-chart', component: BarChart3 },
  { name: 'target', component: Target },
  { name: 'briefcase', component: Briefcase },
  { name: 'store', component: Store },
  { name: 'line-chart', component: LineChart },

  // Communication
  { name: 'phone', component: Phone },
  { name: 'mail', component: Mail },
  { name: 'send', component: Send },
  { name: 'bell', component: Bell },
  { name: 'bell-ring', component: BellRing },

  // Media & Content
  { name: 'camera', component: Camera },
  { name: 'image', component: Image },
  { name: 'video', component: Video },
  { name: 'palette', component: Palette },

  // Settings & Features
  { name: 'settings', component: Settings },
  { name: 'zap', component: Zap },
  { name: 'lock', component: Lock },
  { name: 'unlock', component: Unlock },
  { name: 'eye', component: Eye },
  { name: 'check-circle', component: CheckCircle },

  // Layout & Design
  { name: 'layout', component: Layout },
  { name: 'dashboard', component: LayoutDashboard },
  { name: 'grid', component: Grid3X3 },
  { name: 'layers', component: Layers },

  // Misc useful
  { name: 'arrow-right', component: ArrowRight },
  { name: 'check', component: Check },
  { name: 'home', component: Home },
  { name: 'bookmark', component: Bookmark },
  { name: 'bookmark-check', component: BookmarkCheck },
  { name: 'menu', component: Menu },
];

// Helper to get icon component by name (for admin rendering)
export function getIconComponent(name: string): React.ComponentType<LucideProps> | null {
  return ICON_OPTIONS.find((i) => i.name === name)?.component ?? null;
}
