import { SocialFirst } from "@/components/social-first";
import {
  Activity, Bell, Building2, Briefcase, CalendarDays, Clapperboard,
  Menu, MessageCircle, Music2, Plus, Search, Store, UserRound, Users,
  Megaphone,
} from "lucide-react";

type News = { id: string; title: string; image?: string; category?: string; ts: number; views?: number; status?: string };

type Props = {
  me: string;
  face?: string;
  authed: boolean;
  news?: News[];
  onLikes: () => void;
  onSend: () => void;
  onCreate: () => void;
  onMe: () => void;
  onMenu: () => void;
  onOpenNews: (id?: string) => void;
  onOpen?: (key: string) => void;
  onNeedAuth: () => void;
};

const HUBS = [
  { key: "cinema", label: "Cinema", sub: "Watch & vote", icon: Clapperboard },
  { key: "jobs", label: "Jobs", sub: "Hire · Apply", icon: Briefcase },
  { key: "market", label: "Market", sub: "Shop local", icon: Store },
  { key: "music", label: "Music", sub: "Artists live", icon: Music2 },
  { key: "communities", label: "Rooms", sub: "Chat live", icon: Users },
  { key: "ads", label: "Ads", sub: "Promote", icon: Megaphone },
  { key: "rent", label: "Rent", sub: "Find a space", icon: Building2 },
  { key: "spaces", label: "Events", sub: "Happenings", icon: CalendarDays },
];

export function SocialFirstNative(props: Props) {
  const open = (key: string) => props.onOpen?.(key);
  const create = () => props.authed ? props.onCreate() : props.onNeedAuth();

  return (
    <div className="kilode-native-wrap">
      <SocialFirst {...props} />
      <header className="kn-header">
        <button type="button" className="kn-menu" aria-label="Open menu" onClick={props.onMenu}><Menu size={19} /></button>
        <button type="button" className="kn-brand" aria-label="Kilode home" onClick={() => { window.location.href = "/"; }}>
          Kilode<span>!</span>
        </button>
        <label className="kn-search">
          <Search size={15} aria-hidden="true" />
          <input aria-label="Search Kilode" placeholder="Search" onKeyDown={(event) => {
            if (event.key === "Enter" && event.currentTarget.value.trim()) open("search");
          }} />
        </label>
        <div className="kn-actions">
          <button type="button" aria-label="Notifications" onClick={props.onLikes}><Bell size={18} /></button>
          <button type="button" aria-label="Messages" onClick={props.onSend}><MessageCircle size={18} /></button>
          {props.authed
            ? <button type="button" className="kn-avatar" aria-label="My profile" onClick={props.onMe}><img src={props.face || "/favicon-48.png"} alt="" /></button>
            : <button type="button" className="kn-join" onClick={props.onNeedAuth}>Join</button>}
        </div>
      </header>

      <div className="kn-ticker" aria-label="Kilode live ticker">
        <strong><i /> LIVE</strong>
        <div><span>Talk news. Real people. · Nigeria and the world · Stories worth talking about · </span><span aria-hidden="true">Talk news. Real people. · Nigeria and the world · Stories worth talking about · </span></div>
      </div>

      <nav className="kn-hubs" aria-label="Explore Kilode">
        {HUBS.map(({ key, label, sub, icon: Icon }) => (
          <button key={key} type="button" onClick={() => open(key)}>
            <span className="kn-hub-icon"><Icon size={17} /></span>
            <strong>{label}</strong>
            <small>{sub}</small>
          </button>
        ))}
      </nav>

      <nav className="kn-dock" aria-label="Main navigation">
        <button type="button" className="active" onClick={() => { window.location.href = "/"; }}>
          <Activity size={19} /><span>Feed</span>
        </button>
        <button type="button" onClick={() => open("communities")}>
          <MessageCircle size={19} /><span>Chat</span>
        </button>
        <button type="button" className="create" aria-label="Create" onClick={create}>
          <Plus size={24} />
        </button>
        <button type="button" onClick={() => open("music")}>
          <Music2 size={19} /><span>Music</span>
        </button>
        <button type="button" onClick={props.onMe}>
          <UserRound size={19} /><span>Me</span>
        </button>
      </nav>
    </div>
  );
}
