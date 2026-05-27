import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, Wallet, CreditCard, Settings, Home, Bell, Send, Lock, Plus, 
  Search, Trash, ArrowLeft, ArrowRight, Check, CheckCheck, Clock, ArrowUpRight, ArrowDownLeft, 
  Users, MapPin, Calendar, Wifi, Battery, Signal, ChevronRight, ChevronDown, Coins, QrCode, 
  ShieldCheck, HelpCircle, Activity, FileText, CloudSun, AlertCircle, Share2, Filter,
  MoreVertical, UserPlus, Video, Phone, Play, Pause, Mic, Image, RotateCw, AlertTriangle,
  Ban, VolumeX, Camera, User, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Interfaces for our full-stack chat state
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isRead?: boolean;
  type?: 'text' | 'photo' | 'voice' | 'payment';
  mediaUrl?: string;
  duration?: string;
  isFailed?: boolean;
  isPlaying?: boolean; // locally simulated voice playing state
  isPaid?: boolean;
}

interface Contact {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarBg: string;
  lastMessage: string;
  time: string;
  amount?: string;
  hasTag?: 'HELP' | 'OFFICIAL' | 'NONE';
  unreadCount?: number;
  statusText?: string;
  verified?: boolean;
  isStranger?: boolean;
  isBlocked?: boolean;
  isMuted?: boolean;
  nickname?: string;
  midId?: string;
  phone?: string;
  email?: string;
}

interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: 'in' | 'out';
  category: string;
  timestamp: string;
  status: 'Completed' | 'Pending';
  reference?: string;
}

interface SplitParticipant {
  name: string;
  initials: string;
  avatarBg: string;
  paid: number;
  total: number;
}

const midSearchDatabase = [
  {
    id: 'jack_ding',
    name: '丁建国 (Jack Ding)',
    midId: 'MID:6E1A8B4D',
    phone: '+86 134 2633 8885',
    email: 'jack.ding@meridian.org',
    avatarBg: 'bg-emerald-800',
    initials: 'JD'
  },
  {
    id: 'emma_wood',
    name: 'Emma Wood',
    midId: 'MID:4F9C2E1A',
    email: 'emma.wood@meridian.org',
    avatarBg: 'bg-indigo-600',
    initials: 'EW'
  },
  {
    id: 'david_miller',
    name: 'David Miller',
    midId: 'MID:2D9F3A4B',
    phone: '+1 555-0199',
    avatarBg: 'bg-amber-600',
    initials: 'DM'
  },
  {
    id: 'michael_lee',
    name: 'Michael Lee',
    midId: 'MID:9A3B4C5D',
    email: 'm.lee@meridian.io',
    avatarBg: 'bg-rose-600',
    initials: 'ML'
  },
  {
    id: 'thomas_k',
    name: 'Thomas K.',
    midId: 'MID:1F2E3D4C',
    phone: '+1 555-0182',
    email: 'thomas@meridian.net',
    avatarBg: 'bg-teal-600',
    initials: 'TK'
  },
  {
    id: 'alice_zhao',
    name: '赵安丽 (Alice Zhao)',
    midId: 'MID:3D8E1F9A',
    phone: '+86 188 8888 8888',
    email: 'alice.z@meridian.org',
    avatarBg: 'bg-purple-600',
    initials: 'AZ'
  }
];

// Helper functions to mask phone and email for decentralized ID privacy
const maskPhone = (phone?: string): string => {
  if (!phone) return '';
  const val = phone.trim();
  if (val.startsWith('+86')) {
    const parts = val.split(/\s+/);
    if (parts.length >= 4) {
      return `${parts[0]} ${parts[1]} **** ${parts[3]}`;
    }
  }
  if (val.startsWith('+1')) {
    const parts = val.split(/\s+/);
    if (parts.length >= 2) {
      if (parts[1].includes('-')) {
        const dashParts = parts[1].split('-');
        return `${parts[0]} ${dashParts[0]}-****`;
      }
    }
  }
  return val;
};

const maskEmail = (email?: string): string => {
  if (!email) return '';
  const val = email.trim();
  const parts = val.split('@');
  if (parts.length === 2) {
    const local = parts[0];
    const domain = parts[1];
    if (local.length <= 2) {
      return `${local[0]}***@${domain}`;
    }
    return `${local[0]}***${local[local.length - 1]}@${domain}`;
  }
  return val;
};

// Compute consistent MID for any Contact
const getContactMid = (contact?: Contact): string => {
  if (!contact) return '';
  if (contact.midId) return contact.midId;
  const idStr = contact.id || contact.name;
  let hash = 0;
  for (let i = 0; i < idStr.length; i++) {
    hash = (hash << 5) - hash + idStr.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
  return `MID:${hex.substring(0, 4)}A${hex.substring(4, 7)}`;
};

export default function App() {
  // Mobile Frame Scaling State
  const [isZoomedFrame, setIsZoomedFrame] = useState(false);

  // Helper utility to highlight matching search text beautifully in dark/light screens
  const highlightText = (text: string, highlight: string) => {
    if (!highlight || !highlight.trim()) return text;
    const parts = text.split(new RegExp(`(${highlight.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() ? (
            <strong key={i} className="text-[#00a884] font-black">{part}</strong>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  // Helper utility to extract a snippet centered around the matching keyword, so it is never truncated out of sight
  const getSmartSnippet = (text: string, keyword: string, maxLength: number = 36) => {
    if (!text) return '';
    if (!keyword || !keyword.trim() || text.length <= maxLength) {
      return text;
    }
    const idx = text.toLowerCase().indexOf(keyword.toLowerCase());
    if (idx === -1) {
      return text.substring(0, maxLength) + '...';
    }
    
    // If the keyword is near the beginning, just show from start
    if (idx < maxLength / 2) {
      return text.substring(0, maxLength) + '...';
    }
    
    // Center around the keyword
    const start = Math.max(0, idx - Math.floor(maxLength / 2));
    const end = Math.min(text.length, start + maxLength);
    
    let snippet = text.substring(start, end);
    if (start > 0) {
      snippet = '...' + snippet;
    }
    if (end < text.length) {
      snippet = snippet + '...';
    }
    
    return snippet;
  };

  // Active Bottom Tab
  const [activeTab, setActiveTab] = useState<'home' | 'chat' | 'wallet' | 'credentials' | 'settings'>('chat');

  // Active Top Chat Menu Tab
  const [chatMenuTab, setChatMenuTab] = useState<'chats' | 'contacts' | 'groups'>('chats');

  // User Profile Name State
  const [userName, setUserName] = useState(() => {
    return localStorage.getItem('montserrat_user_name') || 'Alexander Davis';
  });

  // User MID ID State
  const [userMidId, setUserMidId] = useState(() => {
    return localStorage.getItem('montserrat_user_mid') || 'MID:8B9C1D2E';
  });

  // User Balance State
  const [userBalance, setUserBalance] = useState(() => {
    const saved = localStorage.getItem('montserrat_user_balance');
    return saved ? parseFloat(saved) : 248.50;
  });

  // Outstanding splits owed to user
  const [amountOwed, setAmountOwed] = useState(48.00);

  // Active Contact selection for full chat screen
  const [activeContactId, setActiveContactId] = useState<string | null>(null);

  // Chat input
  const [chatText, setChatText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Search input in Chat panel
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  
  // Local search category expansion states
  const [showAllMatchedContacts, setShowAllMatchedContacts] = useState(false);
  const [showAllMatchedGroups, setShowAllMatchedGroups] = useState(false);
  const [showAllMatchedMessages, setShowAllMatchedMessages] = useState(false);

  // Automatically collapse list expansions back to 3 items when the user starts typing a new query
  useEffect(() => {
    setShowAllMatchedContacts(false);
    setShowAllMatchedGroups(false);
    setShowAllMatchedMessages(false);
  }, [searchQuery]);

  // States inside active chat room
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);

  // Dedicated payment screen flow state (USDT/MXCD payment request details, security validation, and transaction details)
  const [pendingPaymentFlow, setPendingPaymentFlow] = useState<{
    isOpen: boolean;
    step: 'request' | 'security' | 'success';
    amount: string;
    beneficiary: {
      id: string;
      name: string;
      mid: string;
      avatarBg: string;
      initials: string;
    };
    msgId: string;
    memo: string;
    gasFee: string;
    network: string;
    txHash: string;
  } | null>(null);

  // Passthrough verification sheet states
  const [paymentPasscode, setPaymentPasscode] = useState('');
  const [isVerifyingPasscode, setIsVerifyingPasscode] = useState(false);
  const [showPasscodeInput, setShowPasscodeInput] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [isInChatSearching, setIsInChatSearching] = useState(false);

  // Log of chat messages per contact
  const [messagesStore, setMessagesStore] = useState<{ [contactId: string]: ChatMessage[] }>(() => {
    const defaultMessages = {
      emma: [
        { 
          id: 'e1', 
          role: 'assistant', 
          content: "Hey Alexander! Hope you are safe on the eastern ridge. Did you manage to test the solar backup batteries?", 
          timestamp: '10:20 AM',
          isRead: true 
        },
        { 
          id: 'e2', 
          role: 'assistant', 
          content: "Are we still on for the solar node setup tomorrow afternoon?", 
          timestamp: '10:27 AM',
          isRead: true 
        }
      ],
      henry: [
        {
          id: 'h_m1',
          role: 'assistant',
          content: "你准备用这玩意干啥",
          timestamp: '中午12:24',
          isRead: true
        },
        {
          id: 'h_m2',
          role: 'user',
          content: "我在做chat功能，要抄这个",
          timestamp: '中午12:24',
          isRead: true
        },
        {
          id: 'h_m3',
          role: 'assistant',
          content: "骚迪斯尼",
          timestamp: '中午12:26',
          isRead: true
        }
      ],
      carlos: [
        { 
          id: 'c1', 
          role: 'assistant', 
          content: "Thanks for coordinating the community volunteer transport for Salem beach cleanup.", 
          timestamp: 'Yesterday',
          isRead: true 
        },
        { 
          id: 'c2', 
          role: 'user', 
          content: "Payment request sent: 50.00 MXCD", 
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true 
        },
        {
          id: 'c3',
          role: 'assistant',
          content: "Payment received: 50.00 MXCD",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        },
        {
          id: 'c4',
          role: 'user',
          content: "Payment sent: 20.00 MXCD",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        }
      ],
      sarah: [
        { 
          id: 's1', 
          role: 'assistant', 
          content: "Hey, can you help split the gardening compost tool costs?", 
          timestamp: 'Yesterday',
          isRead: true 
        },
        { 
          id: 's2', 
          role: 'assistant', 
          content: "Payment request: 15.00 MXCD", 
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true 
        }
      ],
      robert: [
        { 
          id: 'h1', 
          role: 'assistant', 
          content: "Hi Alexander! I checked the community inverter diagnostics, the telemetry shows a normal charging cycle.", 
          timestamp: '8:30 AM',
          isRead: true 
        },
        { 
          id: 'h2', 
          role: 'assistant', 
          content: "Can you help me double-check the residential battery levels?", 
          timestamp: '8:40 AM',
          isRead: false 
        }
      ],
      david: [
        {
          id: 'd1',
          role: 'assistant',
          content: "📷 Receipt verification document",
          type: 'photo',
          mediaUrl: "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400&auto=format&fit=crop",
          timestamp: 'Sunday',
          isRead: true
        }
      ],
      julia: [
        {
          id: 'j1',
          role: 'user',
          content: "📷 Sent a photo of work site",
          type: 'photo',
          mediaUrl: "https://images.unsplash.com/photo-1621451537084-482c730e370a?w=400&auto=format&fit=crop",
          timestamp: 'Saturday',
          isRead: true
        }
      ],
      james: [
        {
          id: 'jm1',
          role: 'assistant',
          content: "[Voice Message]",
          type: 'voice',
          duration: "0:12",
          timestamp: 'Friday',
          isRead: true
        }
      ],
      alice: [
        {
          id: 'al1',
          role: 'user',
          content: "[Voice Message]",
          type: 'voice',
          duration: "0:08",
          timestamp: 'Thursday',
          isRead: true
        }
      ],
      michael: [
        { 
          id: 'm1', 
          role: 'assistant', 
          content: "I've added the taxi contribution to the split card.", 
          timestamp: '9:50 AM',
          isRead: true 
        },
        { 
          id: 'm2', 
          role: 'user', 
          content: "Solar backup node diagram update", 
          isFailed: true,
          timestamp: '9:58 AM'
        }
      ],
      thomas: [
        {
          id: 'th1',
          role: 'user',
          content: "Can we settle the procurement of backup electrical components?",
          timestamp: 'Yesterday',
          isRead: true
        },
        {
          id: 'th2',
          role: 'user',
          content: "Payment request sent: 35.00 MXCD",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        }
      ],
      leo: [
        {
          id: 'l1',
          role: 'user',
          content: "Payment request sent: 40.00 MXCD",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        },
        {
          id: 'l2',
          role: 'assistant',
          content: "Payment request declined",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        }
      ],
      hugo: [
        {
          id: 'hg1',
          role: 'user',
          content: "Payment request sent: 25.00 MXCD",
          type: 'payment',
          timestamp: '3 days ago',
          isRead: true
        },
        {
          id: 'hg2',
          role: 'assistant',
          content: "Payment request expired",
          type: 'payment',
          timestamp: 'Yesterday',
          isRead: true
        }
      ],
      broadcast: [
        { 
          id: 'b1', 
          role: 'assistant', 
          content: "Salem Beach Cleanup rescheduled to Saturday 09:00 AM. Meet near the community deck. Standard cleanup tools and lunch snacks provided. Let's keep Montserrat clean and safe!", 
          timestamp: 'Yesterday',
          isRead: true 
        }
      ],
      'beach-cleanup': [
        { 
          id: 'g1', 
          role: 'assistant', 
          content: "Salem Beach Cleanup group created. Task logs, expense sharing, and live coordinate broadcasts active here.", 
          timestamp: 'Yesterday',
          isRead: true 
        },
        { 
          id: 'g2', 
          role: 'assistant', 
          content: "Michael Lee: I've added the taxi contribution of 12.00 MXDC to the split card. Let's coordinate lunch plans!", 
          timestamp: '9:56 AM',
          isRead: true 
        }
      ]
    };

    const saved = localStorage.getItem('montserrat_chat_store_v7');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Clean up or format any elements and make sure new contacts (e.g. henry) exist
        // Overwrite Sarah G.'s chat messages to make sure she always starts in an unpaid state
        const loaded = { ...defaultMessages, ...parsed };
        loaded.sarah = defaultMessages.sarah;
        return loaded;
      } catch (e) {
        console.error('Failed to parse chat store', e);
      }
    }

    return defaultMessages;
  });

  // Recent contacts list representing Montserrat resident chat list with 12 distinct states
  const [contacts, setContacts] = useState<Contact[]>(() => {
    const defaultContacts: Contact[] = [
      {
        id: 'emma',
        name: 'Emma Smith',
        role: 'Lunch and household transfer',
        initials: 'ES',
        avatarBg: 'bg-[#516F3E]', // Olive green
        lastMessage: "Are we still on for the solar node setup tomorrow afternoon?",
        time: '10:27 AM',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Verified Resident',
        unreadCount: 0
      },
      {
        id: 'henry',
        name: '+61 406 403 109',
        role: '澳大利亚的电话号码 • 非联系人 • 没有共同群组',
        initials: 'HY',
        avatarBg: 'bg-[#7e8c8d]',
        lastMessage: "骚迪斯尼",
        time: '中午12:26',
        hasTag: 'NONE',
        verified: false,
        statusText: '非联系人',
        unreadCount: 0,
        isStranger: true,
        nickname: 'Henry Yu'
      },
      {
        id: 'robert',
        name: 'Robert Harris',
        role: 'Solar Grid Contractor',
        initials: 'RH',
        avatarBg: 'bg-teal-700', // customized color
        lastMessage: "Can you help me double-check the residential battery levels?",
        time: '8:40 AM',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Unread Status',
        unreadCount: 2
      },
      {
        id: 'david',
        name: 'David Miller',
        role: 'Logistics Volunteer',
        initials: 'DM',
        avatarBg: 'bg-emerald-700',
        lastMessage: "📷 Photo",
        time: 'Sunday',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Photo File',
        unreadCount: 0
      },
      {
        id: 'james',
        name: 'James Wilson',
        role: 'Montserrat Community lead',
        initials: 'JW',
        avatarBg: 'bg-amber-700',
        lastMessage: "[Voice Message]",
        time: 'Friday',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Audio Memo',
        unreadCount: 0
      },
      {
        id: 'michael',
        name: 'Michael Lee',
        role: 'Shared taxi contribution',
        initials: 'ML',
        avatarBg: 'bg-[#DF5C45]', // Red-orange
        lastMessage: "Solar backup node diagram update",
        time: '9:58 AM',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Failed Message',
        unreadCount: 0
      },
      {
        id: 'thomas',
        name: 'Thomas K.',
        role: 'Supply Split (Request sent)',
        initials: 'TK',
        avatarBg: 'bg-orange-600',
        lastMessage: "Payment request sent: 35.00 MXCD",
        time: 'Yesterday',
        amount: '35.00 MXCD',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Request sent by me',
        unreadCount: 0
      },
      {
        id: 'carlos',
        name: 'Carlos Vance',
        role: 'Community Split (Recipient paid)',
        initials: 'CV',
        avatarBg: 'bg-blue-600',
        lastMessage: "Payment received: 50.00 MXCD",
        time: 'Yesterday',
        amount: '50.00 MXCD',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Paid by recipient',
        unreadCount: 0
      },
      {
        id: 'leo',
        name: 'Leo S.',
        role: 'Materials Split (Declined split)',
        initials: 'LS',
        avatarBg: 'bg-rose-600',
        lastMessage: "Payment request declined",
        time: 'Yesterday',
        amount: '40.00 MXCD',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Declined by recipient',
        unreadCount: 0
      },
      {
        id: 'hugo',
        name: 'Hugo W.',
        role: 'Expired Bill (Request expired)',
        initials: 'HW',
        avatarBg: 'bg-stone-500',
        lastMessage: "Payment request expired",
        time: '3 days ago',
        amount: '25.00 MXCD',
        hasTag: 'NONE',
        verified: true,
        statusText: 'Request expired',
        unreadCount: 0
      },
      {
        id: 'sarah',
        name: 'Sarah G.',
        role: 'Gardening Split (Requested)',
        initials: 'SG',
        avatarBg: 'bg-amber-500',
        lastMessage: "Payment request: 15.00 MXCD",
        time: 'Yesterday',
        amount: '15.00 MXCD',
        hasTag: 'NONE',
        verified: false,
        statusText: 'Pending payment request',
        unreadCount: 1
      }
    ];

    const saved = localStorage.getItem('montserrat_contacts_store_v7');
    let loadedContacts = defaultContacts;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          loadedContacts = parsed;
        }
      } catch (e) {
        console.error('Failed to parse contacts store', e);
      }
    }

    // Auto-sanitize contacts list if chat history already contains an "added" system message
    const savedChatsRaw = localStorage.getItem('montserrat_chat_store_v7');
    if (savedChatsRaw) {
      try {
        const chatStore = JSON.parse(savedChatsRaw);
        loadedContacts = loadedContacts.map(c => {
          const messages = chatStore[c.id];
          if (Array.isArray(messages) && messages.some(m => 
            m.content.includes('added') || 
            m.content.includes('contacts') || 
            m.content.includes('好友') || 
            m.content.includes('添加') ||
            m.content.includes('accepted')
          )) {
            // This contact was added in past messages! Force them to be a verified contact instead of a stranger
            if (c.isStranger || !c.verified || c.name.startsWith('+61')) {
              return {
                ...c,
                isStranger: false,
                verified: true,
                name: c.id === 'henry' ? 'Henry Yu' : (c.nickname || c.name),
                statusText: 'Verified Resident',
                role: c.midId || 'Verified Member'
              };
            }
          }
          return c;
        });
      } catch (e) {
        console.error('Failed to auto-sanitize from chat store', e);
      }
    }

    return loadedContacts;
  });

  // Financial splits participants for Salem Beach Cleanup Card
  const [splitParticipants, setSplitParticipants] = useState<SplitParticipant[]>([
    { name: 'Emma Smith', initials: 'ES', avatarBg: 'bg-[#516F3E]', paid: 24.00, total: 24.00 },
    { name: 'Michael Lee', initials: 'ML', avatarBg: 'bg-[#DF5C45]', paid: 24.00, total: 24.00 },
    { name: 'Carlos Vance', initials: 'CV', avatarBg: 'bg-blue-600', paid: 24.00, total: 24.00 },
    { name: 'Sarah G.', initials: 'SG', avatarBg: 'bg-amber-500', paid: 24.00, total: 24.00 },
    { name: 'Resident Helper', initials: 'RH', avatarBg: 'bg-[#C6F53E] text-stone-950', paid: 0, total: 24.00 }, // Undercollected
    { name: 'You (Alexander)', initials: 'AD', avatarBg: 'bg-stone-800', paid: 0, total: 24.00 } // Undercollected
  ]);

  // Transaction History
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('montserrat_user_transactions');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: 't1', title: 'Emma Smith (Lunch Transfer)', amount: 20.00, type: 'in', category: 'Social Split', timestamp: 'Today, 10:24 AM', status: 'Completed', reference: 'REF-EMMA-S821' },
      { id: 't2', title: 'Michael Lee (Taxi Split)', amount: 12.00, type: 'in', category: 'Transport', timestamp: 'Today, 9:55 AM', status: 'Completed', reference: 'REF-MICH-T944' },
      { id: 't3', title: 'St. Peter’s Café (Coffee & Pie)', amount: 18.50, type: 'out', category: 'Food & Drink', timestamp: 'Yesterday, 3:20 PM', status: 'Completed', reference: 'REF-STP-C119' },
      { id: 't4', title: 'Community Pass Issuance', amount: 5.00, type: 'out', category: 'Registry Fee', timestamp: '3 days ago', status: 'Completed', reference: 'REF-GOV-ID032' },
      { id: 't5', title: 'Government Welfare Deposit', amount: 150.00, type: 'in', category: 'System Credit', timestamp: '5 days ago', status: 'Completed', reference: 'REF-ECCB-D891' }
    ];
  });

  // Modal or sub-screen for Salem Beach Cleanup group split details
  const [isSplitDetailOpen, setIsSplitDetailOpen] = useState(false);

  // Quick Action Modals
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payTarget, setPayTarget] = useState('emma');
  const [payNotes, setPayNotes] = useState('');

  // Request Split Modal
  const [isSplitRequestOpen, setIsSplitRequestOpen] = useState(false);
  const [splitEventName, setSplitEventName] = useState('');
  const [splitEventCost, setSplitEventCost] = useState('');
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);

  // MID (Meridian DID) Add Contact and QR Code Scanner states
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [contactInfoId, setContactInfoId] = useState<string | null>(null);
  const [selectedSearchProfile, setSelectedSearchProfile] = useState<{
    id: string;
    name: string;
    midId: string;
    phone?: string;
    email?: string;
    avatarBg: string;
    initials: string;
  } | null>(null);
  const [isQrCodeScreenOpen, setIsQrCodeScreenOpen] = useState(false);
  const [activeQrTab, setActiveQrTab] = useState<'my-qr' | 'scan-qr'>('my-qr');
  const [scannedAcctFound, setScannedAcctFound] = useState(false);
  
  const [scannedUser, setScannedUser] = useState<{
    id: string;
    name: string;
    midId: string;
    phone?: string;
    email?: string;
    avatarBg: string;
    initials: string;
  } | null>(null);

  const [addContactFirstName, setAddContactFirstName] = useState('');
  const [addContactLastName, setAddContactLastName] = useState('');
  const [addContactPhone, setAddContactPhone] = useState('');
  const [countryCode, setCountryCode] = useState('CN +86');
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);

  // New MID search input state
  const [midSearchQuery, setMidSearchQuery] = useState('');
  const [searchTab, setSearchTab] = useState<'mid' | 'phone-email'>('mid');
  const [searchMid, setSearchMid] = useState('');
  const [searchPhoneEmail, setSearchPhoneEmail] = useState('');
  const [phoneAreaCode, setPhoneAreaCode] = useState('+86');
  const [isAreaCodeDropdownOpen, setIsAreaCodeDropdownOpen] = useState(false);
  const [isAccountNotFoundDialogOpen, setIsAccountNotFoundDialogOpen] = useState(false);
  const [notFoundDialogMsg, setNotFoundDialogMsg] = useState('');

  // WeChat Style Friend Verification Add Flow State
  const [weChatAddFlow, setWeChatAddFlow] = useState<{
    isOpen: boolean;
    contactId: string;
    contactName: string;
    remark: string;
    verificationMsg: string;
    selectedPermission: 'all' | 'chat_only';
    tags: string[];
    source: 'profile' | 'char_banner' | 'chat_menu' | 'qr' | 'search';
    rawProfile?: any;
  } | null>(null);

  const [weChatRemark, setWeChatRemark] = useState('');
  const [weChatVerification, setWeChatVerification] = useState('');
  const [weChatPermission, setWeChatPermission] = useState<'all' | 'chat_only'>('all');
  const [weChatTags, setWeChatTags] = useState<string[]>([]);
  const [newCustomTag, setNewCustomTag] = useState('');

  // Auto initialize WeChat state helper values
  useEffect(() => {
    if (weChatAddFlow) {
      setWeChatRemark(weChatAddFlow.remark);
      setWeChatVerification(weChatAddFlow.verificationMsg);
      setWeChatPermission(weChatAddFlow.selectedPermission);
      setWeChatTags(weChatAddFlow.tags || []);
      setNewCustomTag('');
    }
  }, [weChatAddFlow]);

  // WhatsApp style phone number validation info alert dialogs state
  const [phoneVerifAlert, setPhoneVerifAlert] = useState<{
    type: 'invalid_format' | 'unregistered';
    fullNumber: string;
  } | null>(null);

  // QR scanner scan trigger simulation
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerFeedback, setScannerFeedback] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Dynamic layout adjustment for soft keyboard
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isShiftActive, setIsShiftActive] = useState(false);
  const [keyboardLayoutMode, setKeyboardLayoutMode] = useState<'abc' | '123'>('abc');

  const isMobileDevice = typeof window !== 'undefined' && (
    /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || 
    ('ontouchstart' in window) || 
    (navigator.maxTouchPoints > 0)
  );

  const activeKeyboardOffset = keyboardOffset > 30 
    ? keyboardOffset 
    : (isKeyboardVisible && isMobileDevice ? 275 : 0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;

    const handleResize = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      
      // Calculate how much height is taken by the software keyboard
      const offset = window.innerHeight - vv.height;
      setKeyboardOffset(offset > 30 ? offset : 0);
    };

    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);
    
    handleResize();

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
        window.visualViewport.removeEventListener('scroll', handleResize);
      }
    };
  }, []);

  // Auto-scroll inside chat screen
  useEffect(() => {
    const timer = setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
    return () => clearTimeout(timer);
  }, [activeContactId, messagesStore, isKeyboardVisible, isAttachmentMenuOpen, keyboardOffset, isTyping]);

  // Cache state in local storage
  useEffect(() => {
    localStorage.setItem('montserrat_chat_store_v7', JSON.stringify(messagesStore));
    localStorage.setItem('montserrat_user_balance', userBalance.toFixed(2));
    localStorage.setItem('montserrat_user_transactions', JSON.stringify(transactions));
    localStorage.setItem('montserrat_user_name', userName);
    localStorage.setItem('montserrat_user_mid', userMidId);
    localStorage.setItem('montserrat_contacts_store_v7', JSON.stringify(contacts));
  }, [messagesStore, userBalance, transactions, userName, userMidId, contacts]);

  // Auto-calculate owed amounts depending on split statuses
  useEffect(() => {
    // Total unpaid from Salem Beach Cleanup split for Resident + You
    const unpaidParticipants = splitParticipants.filter(p => p.paid < p.total);
    const sumUnpaid = unpaidParticipants.reduce((acc, p) => acc + (p.total - p.paid), 0);
    setAmountOwed(sumUnpaid);
  }, [splitParticipants]);

  // Send message using backend API (or fallback if API key missing)
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatText.trim() || !activeContactId) return;

    const userMessageContent = chatText.trim();
    setChatText('');

    // Construct the new user message
    const timestampStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: 'u_' + Date.now(),
      role: 'user',
      content: userMessageContent,
      timestamp: timestampStr,
      isRead: true
    };

    // Update messages store
    const currentList = messagesStore[activeContactId] || [];
    const updatedList = [...currentList, userMsg];
    
    // Update active chat list
    setMessagesStore(prev => ({
      ...prev,
      [activeContactId]: updatedList
    }));

    // Update contacts list last message preview
    setContacts(prev => prev.map(c => {
      if (c.id === activeContactId) {
        return {
          ...c,
          lastMessage: userMessageContent,
          time: timestampStr
        };
      }
      return c;
    }));

    setIsTyping(true);

    try {
      // Create request payload carrying messages & contact id
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedList.map(m => ({ role: m.role, content: m.content })),
          contactId: activeContactId,
          userName: userName
        })
      });

      const data = await response.json();

      setIsTyping(false);

      if (response.ok && data.content) {
        const replyMsg: ChatMessage = {
          id: 'ai_' + Date.now(),
          role: 'assistant',
          content: data.content,
          timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          isRead: true
        };

        setMessagesStore(prev => ({
          ...prev,
          [activeContactId]: [...(prev[activeContactId] || []), replyMsg]
        }));

        setContacts(prev => prev.map(c => {
          if (c.id === activeContactId) {
            return {
              ...c,
              lastMessage: data.content,
              time: replyMsg.timestamp
            };
          }
          return c;
        }));
      } else {
        // Fallback simulation representing normal conversational flows
        generateSimulatedResponse(activeContactId, userMessageContent);
      }
    } catch (err) {
      console.error('API Send failed, fallback to local simulator', err);
      setIsTyping(false);
      generateSimulatedResponse(activeContactId, userMessageContent);
    }
  };

  // Retry sending a failed message
  const handleRetryMessage = (msgId: string) => {
    if (!activeContactId) return;
    setMessagesStore(prev => {
      const updated = { ...prev };
      updated[activeContactId] = (updated[activeContactId] || []).map(m => {
        if (m.id === msgId) {
          return { ...m, isFailed: false }; // Clear failed state
        }
        return m;
      });
      localStorage.setItem('montserrat_chat_store_v7', JSON.stringify(updated));
      return updated;
    });

    setContacts(prev => prev.map(c => {
      if (c.id === activeContactId) {
        return {
          ...c,
          lastMessage: "Message sent successfully"
        };
      }
      return c;
    }));
  };

  // Helper to send or receive a photo
  const handleSendPhotoMessage = (isOutgoing: boolean) => {
    if (!activeContactId) return;
    const timestampStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const photoUrls = [
      "https://images.unsplash.com/photo-1621451537084-482c730e370a?w=400&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1581094288338-2314dddb7ecc?w=400&auto=format&fit=crop"
    ];
    // randomly pick one
    const randomPhoto = photoUrls[Math.floor(Math.random() * photoUrls.length)];

    const msg: ChatMessage = {
      id: 'photo_' + Date.now(),
      role: isOutgoing ? 'user' : 'assistant',
      content: isOutgoing ? "📷 Sent a photo of work site" : "📷 Here is the document receipt for Montserrat verification",
      type: 'photo',
      mediaUrl: randomPhoto,
      timestamp: timestampStr,
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [activeContactId]: [...(prev[activeContactId] || []), msg]
    }));

    setContacts(prev => prev.map(c => {
      if (c.id === activeContactId) {
        return {
          ...c,
          lastMessage: isOutgoing ? "📷 Photo" : "📷 Receipt document photo",
          time: timestampStr
        };
      }
      return c;
    }));
  };

  // Handle uploading real photos from file selector/camera capture
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeContactId) return;
    const reader = new FileReader();
    reader.onload = () => {
      const timestampStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const msg: ChatMessage = {
        id: 'photo_' + Date.now(),
        role: 'user',
        content: "📷 Sent a photo",
        type: 'photo',
        mediaUrl: reader.result as string,
        timestamp: timestampStr,
        isRead: true
      };

      setMessagesStore(prev => ({
        ...prev,
        [activeContactId]: [...(prev[activeContactId] || []), msg]
      }));

      setContacts(prev => prev.map(c => {
        if (c.id === activeContactId) {
          return {
            ...c,
            lastMessage: "📷 Photo",
            time: timestampStr
          };
        }
        return c;
      }));
    };
    reader.readAsDataURL(file);
    // clear input value so exact same file can be uploaded again
    e.target.value = '';
  };

  // Close all bottom inputs & keyboard focus on tapping messaging box
  const handleCloseAllPanels = () => {
    setIsAttachmentMenuOpen(false);
    setIsKeyboardVisible(false);
    if (chatInputRef.current) {
      chatInputRef.current.blur();
    }
  };

  // Helper to send or receive a voice memo
  const handleSendVoiceMessage = (isOutgoing: boolean) => {
    if (!activeContactId) return;
    const timestampStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const durations = ["0:12", "0:08", "0:24", "0:15"];
    const randomDur = durations[Math.floor(Math.random() * durations.length)];

    const msg: ChatMessage = {
      id: 'voice_' + Date.now(),
      role: isOutgoing ? 'user' : 'assistant',
      content: "[Voice Message]",
      type: 'voice',
      duration: randomDur,
      isPlaying: false,
      timestamp: timestampStr,
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [activeContactId]: [...(prev[activeContactId] || []), msg]
    }));

    setContacts(prev => prev.map(c => {
      if (c.id === activeContactId) {
        return {
          ...c,
          lastMessage: isOutgoing ? "🎤 Voice message" : "🎤 Voice message",
          time: timestampStr
        };
      }
      return c;
    }));
  };

  // Helper to simulate a failing message (due to network or offline factors)
  const handleSendFailedMessageText = (customText?: string) => {
    if (!activeContactId) return;
    const timestampStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const textToSend = customText || "Checking community network status...";
    
    const msg: ChatMessage = {
      id: 'fail_' + Date.now(),
      role: 'user',
      content: textToSend,
      type: 'text',
      isFailed: true,
      timestamp: timestampStr
    };

    setMessagesStore(prev => ({
      ...prev,
      [activeContactId]: [...(prev[activeContactId] || []), msg]
    }));

    setContacts(prev => prev.map(c => {
      if (c.id === activeContactId) {
        return {
          ...c,
          lastMessage: `⚠️ Failed: ${textToSend}`,
          time: timestampStr
        };
      }
      return c;
    }));
  };

  // Conversational response Simulator if backend fails or needs specialized logic
  const generateSimulatedResponse = (cid: string, text: string) => {
    let responseText = '';
    const lower = text.toLowerCase();

    if (cid === 'emma') {
      if (lower.includes('thanks') || lower.includes('received') || lower.includes('got it')) {
        responseText = "Awesome! Glad the 24.00 MXCD made it easily to your digital pass. What are you planning for lunch today? Meet me at St. Peter's?";
      } else if (lower.includes('lunch') || lower.includes('eat') || lower.includes('cafe')) {
        responseText = "Yes! St. Peter's Café has fresh saltfish patties today. I'll head over around 12:15. Should I reserve a table for us?";
      } else if (lower.includes('cleanup') || lower.includes('beach')) {
        responseText = "I'm so excited for the Salem Beach Cleanup on Saturday! Let's split a sunscreen bottle too!";
      } else {
        responseText = "That sounds lovely! Let's catch up more at the community cleanup. I can split any extra expenses here on LoreForge Resident Wallet.";
      }
    } else if (cid === 'michael') {
      if (lower.includes('taxi') || lower.includes('payment') || lower.includes('money')) {
        responseText = "You're very welcome! Splitting the taxi with Montserrat Digital Resident is so convenient. Let's do it again next commute.";
      } else if (lower.includes('cleanup') || lower.includes('beach') || lower.includes('volunteer')) {
        responseText = "I've already registered for Salem Beach Cleanup. I have 4 rakes in my garage, I will load them in my truck!";
      } else {
        responseText = "Nice, buddy! Let's arrange more splits later. We should check our Wallet balance before heading out.";
      }
    } else if (cid === 'helpdesk') {
      if (lower.includes('water') || lower.includes('leak') || lower.includes('broken')) {
        responseText = "I heard from Maria Underwood that they are running checks on the main pipes as well. I'll ask her to message you with details.";
      } else if (lower.includes('solar') || lower.includes('battery') || lower.includes('power')) {
        responseText = "Yes, my battery pack levels are fully loaded today! If you need a backup charger, let me know, and I can bring a portable solar panel over.";
      } else {
        responseText = "Sounds like a solid plan. Let me know if you need any assistance testing the off-grid solar node on your side.";
      }
    } else if (cid === 'utilities') {
      responseText = "Maria: Hi! St. Peter's reservoir cleaning is going as planned this Wednesday. Let's touch base about organizing water storage plans for our street.";
    } else if (cid === 'broadcast') {
      responseText = "Montserrat News bulletin: Salem Community Center clinic has updated hours: Mon-Fri 08:00 - 13:00 with fully certified nursing support. Registration is free with your resident credential pass.";
    } else if (cid === 'beach-cleanup') {
      if (lower.includes('bag') || lower.includes('trash')) {
        responseText = "Emma Smith: Excellent! I will split the cost of the biodegradable heavy bags. Just request an MXCD transfer from the Salem Beach Cleanup card.";
      } else {
        responseText = "Michael Lee: No problem! I'll pick up some refreshments and add it to Salem Beach Cleanup group split.";
      }
    }

    const replyMsg: ChatMessage = {
      id: 'ai_' + Date.now(),
      role: 'assistant',
      content: responseText || `Thanks for the updates! We reside in beautiful Montserrat and appreciate our digital chat portal updates.`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setTimeout(() => {
      setMessagesStore(prev => ({
        ...prev,
        [cid]: [...(prev[cid] || []), replyMsg]
      }));

      setContacts(prev => prev.map(c => {
        if (c.id === cid) {
          return {
            ...c,
            lastMessage: replyMsg.content,
            time: replyMsg.timestamp
          };
        }
        return c;
      }));
    }, 1500);
  };

  // Open the multi-screen high-fidelity payment workflow instead of instant execution
  const handlePayIncomingRequest = (msgToPay: ChatMessage, amountStr: string) => {
    const targetContact = contacts.find(c => c.id === activeContactId);
    setPendingPaymentFlow({
      isOpen: true,
      step: 'request',
      amount: amountStr,
      beneficiary: {
        id: activeContactId || 'sarah',
        name: targetContact ? targetContact.name : 'Sarah G.',
        mid: targetContact?.midId || getContactMid(targetContact) || '0682A5F0',
        avatarBg: targetContact?.avatarBg || 'bg-amber-500',
        initials: targetContact?.initials || 'SG'
      },
      msgId: msgToPay.id,
      memo: msgToPay.content.includes("compost") ? "Gardening compost tool costs" : msgToPay.content.replace("Payment request: ", "").replace(" MXCD", "") + " shared expenses",
      gasFee: "0.01 MXCD",
      network: "Meridian Chain",
      txHash: "0x5f0cf" + Math.floor(Math.random() * 100000).toString(16) + "7674760b613e11f45f57e5dac3da66daeed" + Math.floor(Math.random() * 100).toString()
    });
  };

  // Helper executing the actual state shifts and coin transfers on-chain
  const handleExecuteActualPaymentOnChain = () => {
    if (!pendingPaymentFlow) return;
    const { amount, beneficiary, msgId } = pendingPaymentFlow;
    const amtNum = parseFloat(amount) || 15.00;

    // Deduct balance
    setUserBalance(prev => {
      const updated = Math.max(0, prev - amtNum);
      localStorage.setItem('montserrat_user_balance', updated.toFixed(2));
      return updated;
    });

    // Update the original request in setMessagesStore to mark isPaid: true
    setMessagesStore(prev => {
      const updated = { ...prev };
      const contactId = beneficiary.id;
      if (updated[contactId]) {
        updated[contactId] = updated[contactId].map(m => {
          if (m.id === msgId) {
            return {
              ...m,
              isPaid: true,
              content: `Payment sent: ${amtNum.toFixed(2)} MXCD`
            };
          }
          return m;
        });
      }
      return updated;
    });

    // Add to transaction history
    const newTx: Transaction = {
      id: 'tx_p_' + Date.now(),
      title: `Transfer to ${beneficiary.name} (Request Settle)`,
      amount: amtNum,
      type: 'out',
      category: 'Resident Wallet Send',
      timestamp: 'Today, ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: 'Completed',
      reference: 'TX-REF-' + Math.floor(Math.random() * 900000 + 100000)
    };
    setTransactions(prev => [newTx, ...prev]);

    // Update contact list lastMessage
    setContacts(prev => {
      return prev.map(c => {
        if (c.id === beneficiary.id) {
          return {
            ...c,
            lastMessage: `Payment sent: ${amtNum.toFixed(2)} MXCD`,
            statusText: 'Paid by me',
            unreadCount: 0
          };
        }
        return c;
      });
    });

    // Append simulated response from assistant to thank the user
    setTimeout(() => {
      const replyMsg: ChatMessage = {
        id: 'tx_reply_auto_' + Date.now(),
        role: 'assistant',
        content: `Got it! Just checked progress. The on-chain txn of ${amtNum.toFixed(2)} MXCD is confirmed. Thanks! 🙏`,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        isRead: true
      };
      setMessagesStore(prev => {
        const updated = { ...prev };
        if (beneficiary.id) {
          updated[beneficiary.id] = [...(updated[beneficiary.id] || []), replyMsg];
        }
        return updated;
      });
      setContacts(prev => prev.map(c => {
        if (c.id === beneficiary.id) {
          return {
            ...c,
            lastMessage: replyMsg.content,
            time: replyMsg.timestamp
          };
        }
        return c;
      }));
    }, 1200);
  };

  // WeChat Style Friend Verification Confirmation
  const handleConfirmWeChatAdd = (
    contactId: string, 
    remark: string, 
    verificationMsg: string, 
    permission: 'all' | 'chat_only',
    rawProfile?: any
  ) => {
    const finalRemark = remark.trim() || weChatAddFlow?.contactName || 'New Contact';
    
    // Find if contact exists
    const exists = contacts.some(c => c.id === contactId);
    
    let targetContact: Contact;
    
    if (exists) {
      setContacts(prev => prev.map(c => {
        if (c.id === contactId) {
          const finalMsgStr = `🤝 You accepted ${finalRemark}'s contact request.`;
          return {
            ...c,
            name: finalRemark,
            nickname: c.nickname || c.name, // Keep original nickname/name if not already populated
            isStranger: false,
            verified: true,
            statusText: 'Verified Resident',
            lastMessage: finalMsgStr,
            role: c.midId || c.phone || c.email || 'Verified Member',
            time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
          };
        }
        return c;
      }));
    } else {
      // Create a brand new contact
      const profile = rawProfile || {
        id: contactId,
        name: finalRemark,
        midId: contactId.startsWith('MID:') ? contactId : ('MID:' + contactId.substring(0, 8).toUpperCase()),
        initials: finalRemark.substring(0, 2).toUpperCase(),
        avatarBg: 'bg-gradient-to-tr from-[#00a884] to-[#25d366]'
      };
      
      const finalMsgStr = `🤝 You accepted ${finalRemark}'s contact request.`;
      targetContact = {
        id: profile.id,
        name: finalRemark,
        role: profile.midId || profile.phone || profile.email || 'Verified Member',
        initials: profile.initials || finalRemark.substring(0, 2).toUpperCase(),
        avatarBg: profile.avatarBg || 'bg-gradient-to-tr from-[#00a884] to-[#25d366]',
        lastMessage: finalMsgStr,
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        unreadCount: 0,
        verified: true,
        statusText: 'Verified MID Account',
        isStranger: false,
        midId: profile.midId,
        phone: profile.phone,
        email: profile.email
      };
      
      setContacts(prev => {
        const filtered = prev.filter(c => c.id !== contactId);
        return [targetContact, ...filtered];
      });
    }

    // Append system message
    const msgContent = `🤝 You accepted ${finalRemark}'s contact request.`;
    const systemMsg: ChatMessage = {
      id: 'sys_wechat_add_' + Date.now(),
      role: 'assistant',
      content: msgContent,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    
    setMessagesStore(prev => {
      const currentMsgs = prev[contactId] || [];
      // To keep conversation tidy and professional, remove previous "added" or "stranger" system messages
      const cleaned = currentMsgs.filter(m => !m.content.includes('添加对方为好友') && !m.content.includes('added') && !m.content.includes('联系人') && !m.content.includes('accepted'));
      return {
        ...prev,
        [contactId]: [...cleaned, systemMsg]
      };
    });

    // Close the flows depending on source
    if (weChatAddFlow?.source === 'profile') {
      setSelectedSearchProfile(null);
      setContactInfoId(null);
    }
    if (weChatAddFlow?.source === 'qr' || weChatAddFlow?.source === 'search') {
      setIsAddContactOpen(false);
      setIsQrCodeScreenOpen(false);
      setScannedAcctFound(false);
    }
    
    // Select active chat
    setActiveContactId(contactId);
    
    // Clear WeChat Flow
    setWeChatAddFlow(null);
  };

  // Add a stranger contact
  const handleAddStrangerContact = (contactId: string) => {
    let contactName = 'Henry Yu';
    setContacts(prev => prev.map(c => {
      if (c.id === contactId) {
        contactName = c.name;
        return {
          ...c,
          isStranger: false,
          verified: true,
          statusText: 'Verified Resident',
          lastMessage: `🤝 You accepted ${c.name}'s contact request.`,
          role: c.midId || c.phone || c.email || 'Verified Member'
        };
      }
      return c;
    }));

    // Append system message
    const systemMsg: ChatMessage = {
      id: 'sys_' + Date.now(),
      role: 'assistant',
      content: `🤝 You accepted ${contactName}'s contact request.`,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    
    setMessagesStore(prev => ({
      ...prev,
      [contactId]: [...(prev[contactId] || []), systemMsg]
    }));
  };

  // Save manual contact from "添加联系人" screen
  const handleSaveContact = () => {
    const fname = addContactFirstName.trim();
    const lname = addContactLastName.trim();
    const phoneNum = addContactPhone.trim();
    if (!fname) {
      alert('请填写名字！');
      return;
    }
    if (!phoneNum) {
      alert('请填写电话号码！');
      return;
    }

    // 1. Check for illegal characters or extremely invalid length
    const cleanNum = phoneNum.replace(/\D/g, ''); // strip spaces, hyphens, etc.
    const hasLetters = /[a-zA-Z]/g.test(phoneNum);

    if (hasLetters || cleanNum.length < 7 || cleanNum.length > 15) {
      setPhoneVerifAlert({
        type: 'invalid_format',
        fullNumber: `${countryCode} ${phoneNum}`
      });
      return;
    }

    // 2. Check if the phone number exists/is registered on WhatsApp.
    // Realistically: Standard 11-digit numbers in China starting with '1' are valid (e.g. 15509691302 or 13426338885).
    // In the user's screenshot, "1550969130" is 10 digits, meaning it's missing 1 digit to be standard 11 digits Chinese number.
    // Therefore, it simulates as unregistered! This matches the user's screenshot exactly!
    const isCn = countryCode.includes('+86');
    const isUs = countryCode.includes('+1');
    const isValidCnMobile = isCn && cleanNum.startsWith('1') && cleanNum.length === 11;
    const isValidUsMobile = isUs && cleanNum.length === 10;
    const isValidOther = !isCn && !isUs && cleanNum.length >= 8 && cleanNum.length <= 12;

    if (!(isValidCnMobile || isValidUsMobile || isValidOther)) {
      setPhoneVerifAlert({
        type: 'unregistered',
        fullNumber: `${countryCode} ${phoneNum}`
      });
      return;
    }

    const newId = 'c_user_' + Date.now();
    const formattedName = `${fname} ${lname}`.trim();
    const initialChars = ((fname[0] || '') + (lname[0] || '')).toUpperCase() || 'U';

    const newContactObj: Contact = {
      id: newId,
      name: formattedName,
      role: `${countryCode} ${phoneNum}`,
      initials: initialChars,
      avatarBg: 'bg-gradient-to-tr from-green-600 to-teal-800',
      lastMessage: `🤝 You accepted ${formattedName}'s contact request.`,
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      unreadCount: 0,
      verified: true,
      statusText: 'Verified Resident',
      isStranger: false
    };

    setContacts(prev => [newContactObj, ...prev]);

    // Append system message in chat
    const systemMsg: ChatMessage = {
      id: 'sys_add_manual_' + Date.now(),
      role: 'assistant',
      content: `🤝 You accepted ${formattedName}'s contact request.`,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [newId]: [systemMsg]
    }));

    // Reset fields and close
    setAddContactFirstName('');
    setAddContactLastName('');
    setAddContactPhone('');
    setIsAddContactOpen(false);

    // Enter chat screen immediately
    setActiveContactId(newId);
  };

  // Add contact via scanned QR Code (Generalized for scannedUser)
  const handleAddContactFromQr = () => {
    // Fallback if no scannedUser is selected
    const activeScanned = scannedUser || {
      id: 'jack_ding',
      name: '丁建国 (Jack Ding)',
      midId: 'MID:6E1A8B4D',
      phone: '+86 134 2633 8885',
      avatarBg: 'bg-emerald-800',
      initials: 'JD'
    };

    const targetContact: Contact = {
      id: activeScanned.id,
      name: activeScanned.name,
      role: activeScanned.midId || activeScanned.phone || activeScanned.email,
      initials: activeScanned.initials,
      avatarBg: activeScanned.avatarBg,
      lastMessage: `🤝 You accepted ${activeScanned.name}'s contact request.`,
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      unreadCount: 0,
      verified: true,
      statusText: 'Verified MID Account',
      isStranger: false,
      midId: activeScanned.midId,
      phone: activeScanned.phone,
      email: activeScanned.email
    };

    setContacts(prev => {
      const filtered = prev.filter(c => c.id !== activeScanned.id);
      return [targetContact, ...filtered];
    });

    const systemMsg: ChatMessage = {
      id: 'sys_qr_add_' + Date.now(),
      role: 'assistant',
      content: `🤝 You accepted ${activeScanned.name}'s contact request.`,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [activeScanned.id]: [systemMsg]
    }));

    setScannedAcctFound(false);
    setIsQrCodeScreenOpen(false);
    setIsAddContactOpen(false);
    setActiveContactId(activeScanned.id);
  };

  // Directly open chat box without adding contact first (or clicking upper region)
  const handleDirectChatJackDing = () => {
    // Fallback if no scannedUser is selected
    const activeScanned = scannedUser || {
      id: 'jack_ding',
      name: '丁建国 (Jack Ding)',
      midId: 'MID:6E1A8B4D',
      phone: '+86 134 2633 8885',
      avatarBg: 'bg-emerald-800',
      initials: 'JD'
    };

    const exists = contacts.some(c => c.id === activeScanned.id);
    if (!exists) {
      const targetContact: Contact = {
        id: activeScanned.id,
        name: activeScanned.name,
        role: activeScanned.midId || activeScanned.phone || activeScanned.email,
        initials: activeScanned.initials,
        avatarBg: activeScanned.avatarBg,
        lastMessage: '临时会话',
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        unreadCount: 0,
        verified: true,
        statusText: 'Verified MID Account',
        isStranger: true,
        midId: activeScanned.midId,
        phone: activeScanned.phone,
        email: activeScanned.email
      };
      setContacts(prev => [targetContact, ...prev]);
    }

    setScannedAcctFound(false);
    setIsQrCodeScreenOpen(false);
    setIsAddContactOpen(false);
    setActiveContactId(activeScanned.id);
  };

  // Add contact via Search Result
  const handleAddContactFromSearch = (user: typeof midSearchDatabase[0]) => {
    const targetContact: Contact = {
      id: user.id,
      name: user.name,
      role: user.midId || user.phone || user.email,
      initials: user.initials,
      avatarBg: user.avatarBg,
      lastMessage: `🤝 You accepted ${user.name}'s contact request.`,
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      unreadCount: 0,
      verified: true,
      statusText: 'Verified MID Account',
      isStranger: false,
      midId: user.midId,
      phone: user.phone,
      email: user.email
    };

    setContacts(prev => {
      const filtered = prev.filter(c => c.id !== user.id);
      return [targetContact, ...filtered];
    });

    const systemMsg: ChatMessage = {
      id: 'sys_search_add_' + Date.now(),
      role: 'assistant',
      content: `🤝 You accepted ${user.name}'s contact request.`,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [user.id]: [systemMsg]
    }));

    setIsAddContactOpen(false);
    setIsQrCodeScreenOpen(false);
    setActiveContactId(user.id);
    setMidSearchQuery(''); // Clear query
  };

  // Chat directly from Search Result without saving first
  const handleDirectChatFromSearch = (user: typeof midSearchDatabase[0]) => {
    const exists = contacts.some(c => c.id === user.id);
    if (!exists) {
      const targetContact: Contact = {
        id: user.id,
        name: user.name,
        role: user.midId || user.phone || user.email,
        initials: user.initials,
        avatarBg: user.avatarBg,
        lastMessage: '临时会话',
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        unreadCount: 0,
        verified: true,
        statusText: 'Verified MID Account',
        isStranger: true,
        midId: user.midId,
        phone: user.phone,
        email: user.email
      };
      setContacts(prev => [targetContact, ...prev]);
    }

    setIsAddContactOpen(false);
    setIsQrCodeScreenOpen(false);
    setActiveContactId(user.id);
    setMidSearchQuery(''); // Clear query
    setSearchMid('');
    setSearchPhoneEmail('');
  };

  // Next step precise handler for MID/Phone/Email search tab
  const handleNextStepSearch = () => {
    let matchedUser = null;

    if (searchTab === 'mid') {
      const q = searchMid.trim().toLowerCase();
      if (!q) return;
      // Precise exact MID comparison
      const searchMidInput = q.replace('mid:', '').trim();
      matchedUser = midSearchDatabase.find(user => {
        const dbMid = user.midId.toLowerCase().replace('mid:', '').trim();
        return dbMid === searchMidInput;
      });
    } else {
      const q = searchPhoneEmail.trim().toLowerCase();
      if (!q) return;

      // Determine if numbers only -> Phone. Or has at least one number and no @.
      // Let's match the user's rule "如果输入的全是数字就是手机". Also ignore standard characters like + - and spaces.
      const digitsOnly = q.replace(/[\s-+]/g, '');
      const isDigits = digitsOnly.length > 0 && /^\d+$/.test(digitsOnly);

      if (isDigits) {
        // Yes, it is a phone search!
        const codeDigits = phoneAreaCode.replace('+', '');
        const targetSearchDigits = codeDigits + digitsOnly;

        matchedUser = midSearchDatabase.find(user => {
          if (!user.phone) return false;
          const userPhoneDigits = user.phone.replace(/[\s-+]/g, '');
          return userPhoneDigits === targetSearchDigits;
        });
      } else {
        // Email search
        matchedUser = midSearchDatabase.find(user => {
          if (!user.email) return false;
          const dbEmail = user.email.toLowerCase().trim();
          // Precise exact email match or prefix username match (friendly)
          return dbEmail === q || dbEmail.split('@')[0] === q;
        });
      }
    }

    if (matchedUser) {
      // Direct transition to the detail slide page
      setSelectedSearchProfile(matchedUser);
    } else {
      // Pop up Alipay style dialog shown in Figure 2
      if (searchTab === 'mid') {
        setNotFoundDialogMsg('你搜索的MID不存在');
      } else {
        setNotFoundDialogMsg('你搜索的手机号/邮箱不存在');
      }
      setIsAccountNotFoundDialogOpen(true);
    }
  };

  // Block contact
  const handleBlockStrangerContact = (contactId: string) => {
    setContacts(prev => prev.map(c => {
      if (c.id === contactId) {
        return {
          ...c,
          isBlocked: true
        };
      }
      return c;
    }));

    // Append system message
    const systemMsg: ChatMessage = {
      id: 'sys_block_' + Date.now(),
      role: 'assistant',
      content: "🚫 You blocked this contact. Unblock to resume messaging.",
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    
    setMessagesStore(prev => ({
      ...prev,
      [contactId]: [...(prev[contactId] || []), systemMsg]
    }));
  };

  // Unblock contact
  const handleUnblockStrangerContact = (contactId: string) => {
    setContacts(prev => prev.map(c => {
      if (c.id === contactId) {
        return {
          ...c,
          isBlocked: false
        };
      }
      return c;
    }));

    // Append system message
    const systemMsg: ChatMessage = {
      id: 'sys_unblock_' + Date.now(),
      role: 'assistant',
      content: "🔓 Contact unblocked successfully.",
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };
    
    setMessagesStore(prev => ({
      ...prev,
      [contactId]: [...(prev[contactId] || []), systemMsg]
    }));
  };

  // Perform a payment transaction
  const handleMakePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(payAmount);
    if (isNaN(amountNum) || amountNum <= 0) return;
    if (amountNum > userBalance) {
      alert('Insufficient MXCD balance!');
      return;
    }

    // Deduct balance
    setUserBalance(prev => prev - amountNum);

    // Get contact info
    const contactObj = contacts.find(c => c.id === payTarget);
    const targetName = contactObj ? contactObj.name : payTarget;

    const newTx: Transaction = {
      id: 'tx_p_' + Date.now(),
      title: `Transfer to ${targetName}`,
      amount: amountNum,
      type: 'out',
      category: 'Resident Wallet Send',
      timestamp: 'Today, ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: 'Completed',
      reference: 'TX-REF-' + Math.floor(Math.random() * 900000 + 100000)
    };

    setTransactions(prev => [newTx, ...prev]);

    // Send payment text indicator into chat store
    const transferMsg: ChatMessage = {
      id: 'tx_chat_' + Date.now(),
      role: 'user',
      content: `Payment sent: ${amountNum.toFixed(2)} MXCD. Note: "${payNotes || 'Funds sent'}"`,
      type: 'payment',
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      [payTarget]: [...(prev[payTarget] || []), transferMsg]
    }));

    // Reset fields & close modal
    setPayAmount('');
    setPayNotes('');
    setIsPayModalOpen(false);

    // Open chat to see output confirmation
    setActiveTab('chat');
    setActiveContactId(payTarget);

    // Simulate response
    setTimeout(() => {
      const replyMsg: ChatMessage = {
        id: 'tx_reply_' + Date.now(),
        role: 'assistant',
        content: `Thank you so much! I have verified receipt of ${amountNum.toFixed(2)} MXCD in my Montserrat Wallet. Really appreciate the fast transfer!`,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        isRead: true
      };
      setMessagesStore(prev => ({
        ...prev,
        [payTarget]: [...(prev[payTarget] || []), replyMsg]
      }));
    }, 2000);
  };

  // Split list calculations
  const totalCostOfGroupSplit = splitParticipants.reduce((acc, p) => acc + p.total, 0);
  const collectedOfGroupSplit = splitParticipants.reduce((acc, p) => acc + p.paid, 0);

  // Settle individual split item logic
  const handlePayOurSplit = () => {
    // Settle target "You (Alexander)"
    const participantIndex = splitParticipants.findIndex(p => p.name.includes('You'));
    if (participantIndex === -1) return;
    const participantObj = splitParticipants[participantIndex];
    if (participantObj.paid >= participantObj.total) {
      alert("You have already paid your split share!");
      return;
    }

    const priceToPay = participantObj.total - participantObj.paid;
    if (priceToPay > userBalance) {
      alert("Insufficient MXCD balance to settle this split!");
      return;
    }

    // Deduct balance
    setUserBalance(prev => prev - priceToPay);

    // Mark paid
    const updatedParticipants = [...splitParticipants];
    updatedParticipants[participantIndex].paid = participantObj.total;
    setSplitParticipants(updatedParticipants);

    // Add transaction log
    const newTx: Transaction = {
      id: 'tx_split_' + Date.now(),
      title: 'Settle Beach Cleanup Split share',
      amount: priceToPay,
      type: 'out',
      category: 'Group Event Split',
      timestamp: 'Today, ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: 'Completed',
      reference: 'TX-REF-' + Math.floor(Math.random() * 900000 + 100000)
    };
    setTransactions(prev => [newTx, ...prev]);

    // Send update log to Beach Cleanup group chat
    const groupNotifyMsg: ChatMessage = {
      id: 'g_tx_' + Date.now(),
      role: 'user',
      content: `✅ Alexander settled my split contribution of ${priceToPay.toFixed(2)} MXCD. Group wallet updated!`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isRead: true
    };

    setMessagesStore(prev => ({
      ...prev,
      'beach-cleanup': [...(prev['beach-cleanup'] || []), groupNotifyMsg]
    }));

    alert(`Successfully transferred ${priceToPay.toFixed(2)} MXCD from your local pass to the event pool!`);
  };

  // Add customized split item
  const handleAddNewSplitItem = (e: React.FormEvent) => {
    e.preventDefault();
    const moneyVal = parseFloat(splitEventCost);
    if (!splitEventName || isNaN(moneyVal) || moneyVal <= 0) return;

    // Distribute cost equally among 6 participants
    const shareVal = parseFloat((moneyVal / 6).toFixed(2));

    const updated = splitParticipants.map(p => {
      return {
        ...p,
        total: p.total + shareVal
      };
    });

    setSplitParticipants(updated);
    setSplitEventName('');
    setSplitEventCost('');
    setIsSplitRequestOpen(false);

    alert(`Added "${splitEventName}" expense. A charge of ${shareVal.toFixed(2)} MXCD was assigned to everyone's active pass!`);
  };

  // Live QR simulation
  const handleTriggerScanner = () => {
    setIsScannerOpen(true);
    setScannerFeedback('Calibrating Montserrat Secure Resident Camera...');
    setTimeout(() => {
      setScannerFeedback('Detecting valid ECCB ECCD/MXCD QR Standard...');
    }, 1500);
    setTimeout(() => {
      setScannerFeedback('Success! Verified Montserrat Public Utilities pass.');
      setUserBalance(prev => prev + 50.00); // Give user simulated cash on scan
      setTransactions(prev => [
        {
          id: 'qr_' + Date.now(),
          title: 'QR Code Promo Credit Received',
          amount: 50.00,
          type: 'in',
          category: 'Promotional Reward',
          timestamp: 'Today, ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          status: 'Completed',
          reference: 'QR-REF-PASS09'
        },
        ...prev
      ]);
      alert('QR Verification Successful: Added 50.00 MXCD promotional credit to your balance!');
      setIsScannerOpen(false);
    }, 3000);
  };

  // Filter contacts by search query
  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full h-screen bg-[#051410] text-stone-100 flex flex-col justify-center items-center p-0 font-sans antialiased overflow-hidden select-none relative">
      
      {/* BACKGROUND DECORATIVE AURAS */}
      <div className="absolute top-20 left-1/4 w-96 h-96 bg-[#C6F53E]/5 rounded-full blur-3xl pointer-events-none z-0" />
      <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-emerald-900/10 rounded-full blur-3xl pointer-events-none z-0" />

      {/* MOBILE DEVICE CONTAINER */}
      <main 
        id="phone-shell" 
        className="w-full md:w-[425px] h-full md:h-[940px] md:max-h-[97vh] bg-[#051410] relative overflow-hidden z-10 flex flex-col md:rounded-[56px] md:border-[12px] md:border-[#1F2421] md:shadow-[0_24px_50px_rgba(3,8,7,0.85)]"
      >
        
        {/* TOP STATUS BAR MOUNTED */}
        <div className={`w-full px-5 pt-3.5 pb-2 flex justify-between items-center text-white/40 select-none z-[60] relative font-medium text-xs flex-none transition-colors duration-200 ${
          isQrCodeScreenOpen || isAddContactOpen ? 'bg-[#121b22]' :
          isScannerOpen ? 'bg-[#040D0B]' :
          activeTab === 'chat' && activeContactId ? 'bg-[#202c33]' : 'bg-[#051410]'
        }`}>
          <span className="tracking-tight text-white/90 font-bold text-[10.5px]">9:41</span>
          
          {/* Subtle Speaker Bezel Center Accent */}
          <div className="w-16 h-1 bg-[#102d25] rounded-full absolute left-1/2 -translate-x-1/2 top-1.5" />

          <div className="flex items-center space-x-1.5 text-white/80">
            <Signal className="h-3 w-3" />
            <Wifi className="h-3 w-3" />
            <Battery className="h-3 w-3 text-[#C1FC35]" />
          </div>
        </div>

        {/* MAIN BODY LAYOUT SWITCHER */}
        <div className={`flex-1 h-0 min-h-0 overflow-y-auto no-scrollbar bg-[#061C16] relative ${
          activeTab === 'chat' && activeContactId ? 'pb-0' : 'pb-6'
        }`}>
          
          {/* SCREEN 1: HOME PANEL */}
          {activeTab === 'home' && (
            <div className="p-4 pt-1 pb-6 space-y-4">
              
              {/* TOP BRAND WITH NOTIFICATIONS */}
              <div className="flex justify-between items-center py-2">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-[#C6F53E] p-0.5 shadow-lg relative flex items-center justify-center">
                    <div className="w-full h-full bg-stone-950 rounded-[10px] flex items-center justify-center font-bold text-[#C6F53E]">
                      M
                    </div>
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-stone-950 rounded-full" />
                  </div>
                  <div>
                    <h1 className="text-white font-bold text-sm leading-tight">Salem Portal</h1>
                    <p className="text-[10px] text-stone-400">Montserrat Community App</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] bg-stone-900/80 text-[#C6F53E] px-2.5 py-1.5 rounded-full font-semibold border border-stone-800 flex items-center gap-1 shadow-inner">
                    <CloudSun className="w-3.5 h-3.5" /> 28°C
                  </span>
                  <button className="p-2.5 bg-stone-900/80 hover:bg-stone-850 rounded-full border border-stone-800 text-stone-300">
                    <Bell className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* WALLET BALANCE HERO RADIAL */}
              <div className="bg-gradient-to-br from-[#0D2E24] to-[#061C16] border border-[#113A2E] rounded-3xl p-5 shadow-2xl relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-[#C6F53E]/5 rounded-full blur-2xl" />
                <span className="text-xs uppercase tracking-wider text-emerald-400/80 font-bold block mb-1">LOCAL COOPERATIVE FUNDS</span>
                <span className="text-4xl font-extrabold text-white block tracking-tight font-serif">
                  {userBalance.toFixed(2)} <span className="text-[#C6F53E] text-lg font-sans font-medium">MXCD</span>
                </span>
                <p className="text-[11px] text-stone-400 mt-2 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-emerald-400 inline-block" /> Equivalent to East Caribbean Dollar (ECD)
                </p>

                {/* Balance splits sub section */}
                <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-stone-850">
                  <div>
                    <span className="text-[10px] text-stone-500 uppercase block">Pending Splits</span>
                    <span className="text-sm font-semibold text-white">{amountOwed.toFixed(2)} MXCD</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-500 uppercase block">Registry Node</span>
                    <span className="text-sm font-semibold text-[#C6F53E]">VERIFIED ID</span>
                  </div>
                </div>
              </div>

              {/* QUICK ACTIONS ROW */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                <button 
                  onClick={handleTriggerScanner}
                  type="button" 
                  className="flex flex-col items-center justify-center bg-stone-900/80 hover:bg-stone-850 border border-stone-850 p-2.5 rounded-2xl cursor-pointer transition-transform duration-150 active:scale-95 text-stone-300 hover:text-white"
                >
                  <QrCode className="w-5 h-5 text-[#C6F53E] mb-1.5" />
                  <span className="text-[10px] font-semibold text-center">Scan QR</span>
                </button>
                <button 
                  onClick={() => setIsPayModalOpen(true)}
                  type="button" 
                  className="flex flex-col items-center justify-center bg-stone-900/80 hover:bg-stone-850 border border-stone-850 p-2.5 rounded-2xl cursor-pointer transition-transform duration-150 active:scale-95 text-stone-300 hover:text-white"
                >
                  <ArrowUpRight className="w-5 h-5 text-[#C6F53E] mb-1.5" />
                  <span className="text-[10px] font-semibold text-center">Transfer</span>
                </button>
                <button 
                  onClick={() => setIsSplitRequestOpen(true)}
                  type="button" 
                  className="flex flex-col items-center justify-center bg-stone-900/80 hover:bg-stone-850 border border-stone-850 p-2.5 rounded-2xl cursor-pointer transition-transform duration-150 active:scale-95 text-stone-300 hover:text-white"
                >
                  <Users className="w-5 h-5 text-sky-400 mb-1.5" />
                  <span className="text-[10px] font-semibold text-center">Split Bill</span>
                </button>
                <button 
                  onClick={() => { setActiveTab('credentials'); }}
                  type="button" 
                  className="flex flex-col items-center justify-center bg-stone-900/80 hover:bg-stone-850 border border-stone-850 p-2.5 rounded-2xl cursor-pointer transition-transform duration-150 active:scale-95 text-stone-300 hover:text-white"
                >
                  <ShieldCheck className="w-5 h-5 text-[#C6F53E] mb-1.5" />
                  <span className="text-[10px] font-semibold text-center">My Pass</span>
                </button>
              </div>

              {/* RESIDENT FLASH ADVISORY CHANNEL */}
              <div className="p-4 bg-emerald-950/20 border border-emerald-800/20 rounded-2xl">
                <div className="flex items-center space-x-2 text-emerald-400 mb-2">
                  <Bell className="w-4 h-4 animate-bounce" />
                  <span className="text-xs font-bold uppercase tracking-wider">NEIGHBORHOOD RESIDENT UPDATE</span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  St. Peter's water reservoir maintenance starts this Wednesday. Maria Underwood is coordinating local reserve sharing and split plans. Reach out to coordinate!
                </p>
                <button 
                  onClick={() => {
                    setActiveTab('chat');
                    setActiveContactId('utilities');
                  }}
                  className="mt-2 text-xs font-bold text-[#C6F53E] flex items-center gap-1 hover:underline"
                >
                  Message Maria Underwood <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* RECENT SETTLEMENT CARD */}
              <div className="bg-stone-900/60 border border-stone-850 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">Active Group Split Overview</h3>
                  <span className="text-[10px] text-[#C6F53E] bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/20 font-bold">1 ACTIVE</span>
                </div>

                <div 
                  onClick={() => setIsSplitDetailOpen(true)}
                  className="bg-[#F8F9F8] text-stone-900 p-3.5 rounded-xl cursor-pointer hover:bg-stone-100 transition-colors"
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] bg-sky-100 text-sky-800 font-bold px-1.5 py-0.5 rounded">WEEKEND CLEANUP</span>
                    <ChevronRight className="w-4 h-4 text-stone-500" />
                  </div>
                  <h4 className="font-bold text-xs text-stone-900">Salem Beach Cleanup</h4>
                  <p className="text-[10px] text-stone-500 mt-1">Lunch & supplies · Sat · 24.00 MXCD/person</p>
                  
                  <div className="mt-3 pt-3 border-t border-stone-200 flex justify-between items-center text-xs">
                    <div>
                      <span className="text-[9px] text-stone-400 block uppercase">Collected share</span>
                      <span className="font-bold text-stone-800">{collectedOfGroupSplit.toFixed(2)} / {totalCostOfGroupSplit.toFixed(2)} MXCD</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] text-stone-400 block uppercase">STILL OWED TO YOU</span>
                      <span className="font-extrabold text-stone-900 text-sm font-serif">48.00 MXCD</span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* SCREEN 2: CHATS & CHAT LIST (THE SCREEN FROM THEMockup) */}
          {activeTab === 'chat' && !activeContactId && (
            <div className="p-4 pt-1 pb-6 space-y-4">
              
              {/* HEADER CAPTURING THE HIGH-FIDELITY SCREENSHOT EXACTLY */}
              <div className="relative z-10">
                <AnimatePresence mode="wait">
                  {!isSearching ? (
                    <motion.div 
                      key="header-normal"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.12 }}
                      className="flex justify-between items-center py-2"
                    >
                      <div className="flex items-center space-x-3">
                        {/* Elegant User/Wallet Avatar */}
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-500 to-[#C1FC35] p-0.5 flex items-center justify-center relative shadow-[0_0_15px_rgba(193,252,53,0.15)] select-none">
                          <div className="w-full h-full bg-stone-900 rounded-full flex items-center justify-center">
                            {/* Glowing user initials */}
                            <span className="font-extrabold text-sm text-[#C1FC35] tracking-wider">AD</span>
                          </div>
                        </div>
                        <div>
                          <h1 className="text-white font-bold text-base tracking-tight leading-tight">{userName}</h1>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 relative z-50">
                        {/* Sleek Search toggle button */}
                        <button 
                          onClick={() => {
                            setIsSearching(true);
                            setIsHeaderMenuOpen(false);
                          }}
                          className="p-2.5 bg-[#0E2C24] hover:bg-stone-900 rounded-full border border-stone-800 text-stone-300 cursor-pointer hover:text-[#C1FC35] transition-colors"
                          title="Search chats"
                        >
                          <Search className="w-4 h-4" />
                        </button>

                        {/* Three dots button */}
                        <div className="relative">
                          <button 
                            onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)}
                            className={`p-2.5 hover:bg-stone-900 rounded-full border text-stone-300 cursor-pointer hover:text-[#C1FC35] transition-all duration-200 ${
                              isHeaderMenuOpen ? 'bg-stone-900 border-[#C1FC35] text-[#C1FC35]' : 'bg-[#0E2C24] border-stone-800'
                            }`}
                            title="More options"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Floating dropdown overlay */}
                          <AnimatePresence>
                            {isHeaderMenuOpen && (
                              <>
                                <div 
                                  className="fixed inset-0 z-40 bg-transparent" 
                                  onClick={() => setIsHeaderMenuOpen(false)} 
                                />
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.92, y: 10 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.92, y: 10 }}
                                  transition={{ duration: 0.15, ease: 'easeOut' }}
                                  className="absolute right-0 mt-2.5 w-32 bg-[#091D19]/95 backdrop-blur-md border border-[#1b4e41] rounded-2xl shadow-2xl py-1.5 z-50 text-xs font-semibold overflow-hidden"
                                >
                                  <button
                                    onClick={() => {
                                      setIsHeaderMenuOpen(false);
                                      setAddContactFirstName('');
                                      setAddContactLastName('');
                                      setAddContactPhone('');
                                      setIsAddContactOpen(true);
                                    }}
                                    className="w-full text-left px-4 py-2.5 hover:bg-[#123C30] text-[#E0E0E0] hover:text-[#C1FC35] transition-colors flex items-center gap-2"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-[#C1FC35]" />
                                    <span>添加联系人</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setIsHeaderMenuOpen(false);
                                      const grpName = prompt('请输入新社区群组名称:');
                                      if (grpName) {
                                        alert(`群组 "${grpName}" 创建成功！`);
                                      }
                                    }}
                                    className="w-full text-left px-4 py-2.5 hover:bg-[#123C30] text-[#E0E0E0] hover:text-[#C1FC35] transition-colors flex items-center gap-2 border-t border-[#123C31]"
                                  >
                                    <Users className="w-3.5 h-3.5 text-[#C1FC35]" />
                                    <span>创建群组</span>
                                  </button>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="header-search"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.12 }}
                      className="flex items-center space-x-2 py-2.5 w-full"
                    >
                      <button 
                        onClick={() => {
                          setIsSearching(false);
                          setSearchQuery('');
                        }}
                        className="p-2.5 bg-[#0E2C24] hover:bg-stone-900 rounded-full border border-stone-800 text-stone-300 cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>

                      <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-500" />
                        <input
                          type="text"
                          autoFocus
                          placeholder="Search chats or contacts..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full bg-[#041612] pl-10 pr-10 py-2.5 text-xs rounded-full border border-[#163a30] focus:border-[#C6F53E] focus:outline-none placeholder:text-stone-600 font-medium text-white shadow-inner"
                        />
                        {searchQuery && (
                          <button 
                            onClick={() => setSearchQuery('')}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white text-xs font-semibold py-1 px-1.5 bg-[#122c24] rounded-md"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {!isSearching ? (
                <>
                  {/* THREE MAIN NAVIGATION TABS FOR THE CHAT SCREEN: Chats, Contacts, Groups */}
                  <div className="flex items-center space-x-2 select-none justify-start px-1">
                    <button
                      onClick={() => setChatMenuTab('chats')}
                      className={`px-3.5 py-1.5 text-[11.5px] rounded-full transition-all duration-150 cursor-pointer ${
                        chatMenuTab === 'chats' 
                          ? 'bg-[#C6F53E] text-stone-950 font-bold shadow-md' 
                          : 'bg-[#0B251E] border border-[#133C30] text-[#849F96] hover:text-white hover:border-emerald-800'
                      }`}
                    >
                      Chats
                    </button>
                    <button
                      onClick={() => setChatMenuTab('contacts')}
                      className={`px-3.5 py-1.5 text-[11.5px] rounded-full transition-all duration-150 cursor-pointer ${
                        chatMenuTab === 'contacts' 
                          ? 'bg-[#C6F53E] text-stone-950 font-bold shadow-md' 
                          : 'bg-[#0B251E] border border-[#133C30] text-[#849F96] hover:text-white hover:border-emerald-800'
                      }`}
                    >
                      Contacts
                    </button>
                    <button
                      onClick={() => setChatMenuTab('groups')}
                      className={`px-3.5 py-1.5 text-[11.5px] rounded-full transition-all duration-150 cursor-pointer ${
                        chatMenuTab === 'groups' 
                          ? 'bg-[#C6F53E] text-stone-950 font-bold shadow-md' 
                          : 'bg-[#0B251E] border border-[#133C30] text-[#849F96] hover:text-white hover:border-emerald-800'
                      }`}
                    >
                      Groups
                    </button>
                  </div>

                  {/* MAIN RECENT CHATS WHITE CARD CONTAINER (from screenshot) */}
                  {chatMenuTab === 'chats' && (
                    <div className="bg-white text-stone-950 rounded-[28px] p-4 shadow-2xl relative">
                      
                      {/* CHATS LIST COMPONENT */}
                      <div className="space-y-2.5">
                        {filteredContacts.length > 0 ? (
                          filteredContacts.map((c) => {
                            const isUnread = c.unreadCount && c.unreadCount > 0;
                            
                            // Dynamically resolve real-time properties from the message log
                            const chatHistory = messagesStore[c.id] || [];
                            const lastMsg = chatHistory[chatHistory.length - 1];
                            
                            let isFailed = false;
                            let isPhoto = false;
                            let isVoice = false;
                            let displayText = c.lastMessage;
                            let voiceDuration = "";
                            let isOutgoing = false;

                            if (lastMsg) {
                              isFailed = !!lastMsg.isFailed;
                              isPhoto = lastMsg.type === 'photo';
                              isVoice = lastMsg.type === 'voice';
                              isOutgoing = lastMsg.role === 'user';
                              
                              if (isVoice) {
                                displayText = "Voice message";
                                voiceDuration = lastMsg.duration || "0:08";
                              } else if (isPhoto) {
                                displayText = "Photo";
                              } else {
                                displayText = lastMsg.content;
                              }
                            } else {
                              // Static fallbacks for initial display list
                              if (c.id === 'sarah' || c.id === 'michael') {
                                isOutgoing = true;
                              }
                              
                              if (c.id === 'michael') {
                                isFailed = true;
                                displayText = "Solar backup node diagram update";
                              } else if (c.id === 'david') {
                                isPhoto = true;
                                displayText = "Photo";
                              } else if (c.id === 'james') {
                                isVoice = true;
                                displayText = "Voice message";
                                voiceDuration = "0:12";
                              }
                            }

                            // Clean up display text values
                            if (displayText === "[Voice Message]") {
                              displayText = "Voice message";
                            }

                            return (
                              <div
                                key={c.id}
                                onClick={() => {
                                  // Mark as read when clicked on
                                  if (isUnread) {
                                    setContacts(prev => prev.map(item => item.id === c.id ? { ...item, unreadCount: 0 } : item));
                                  }
                                  setActiveContactId(c.id);
                                }}
                                className="flex justify-between items-start gap-2.5 cursor-pointer group hover:bg-stone-50/50 p-1 px-1.5 rounded-xl transition-all duration-150 active:scale-98"
                              >
                                {/* Left Avatar circle */}
                                <div className="relative shrink-0">
                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white tracking-widest leading-none ${c.avatarBg} text-[11px] font-sans`}>
                                    {c.initials}
                                  </div>
                                </div>

                                {/* Middle textual section */}
                                <div className="flex-1 min-w-0 pr-1">
                                  <div className="flex items-center space-x-1">
                                    <span className={`font-extrabold text-sm text-stone-900 tracking-tight block truncate group-hover:text-emerald-950 transition-colors ${isUnread ? 'text-[#0B251E] font-black' : ''}`}>
                                      {c.name}
                                    </span>
                                  </div>
                                  <div className={`text-[11px] mt-0.5 font-sans truncate pr-2 flex items-center gap-1 ${
                                    isUnread ? 'text-[#00a884] font-semibold' : 'text-[#7A8E89]'
                                  }`}>
                                    {isFailed && (
                                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 inline-block align-middle" />
                                    )}

                                    {isPhoto ? (
                                      <span className="flex items-center gap-1 truncate shrink-0">
                                        <Image className="w-3.5 h-3.5 text-stone-400" />
                                        <span className="truncate">{displayText}</span>
                                      </span>
                                    ) : isVoice ? (
                                      <span className="flex items-center gap-1 truncate shrink-0">
                                        <Mic className="w-3.5 h-3.5 text-stone-400" />
                                        <span className="truncate">
                                          {displayText}{voiceDuration ? ` (${voiceDuration})` : ''}
                                        </span>
                                      </span>
                                    ) : (
                                      <span className="truncate">{displayText}</span>
                                    )}
                                  </div>
                                </div>

                                {/* Right side Metadata & tags */}
                                <div className="text-right shrink-0 flex flex-col justify-between items-end h-10 select-none">
                                  <span className={`text-[9px] font-semibold tracking-tight font-sans ${isUnread ? 'text-[#00a884] font-bold' : 'text-stone-400'}`}>
                                    {c.time}
                                  </span>

                                  <div className="flex items-center space-x-1.5 mt-0.5">
                                    {c.isMuted && (
                                      <VolumeX className="w-3.5 h-3.5 text-stone-400 shrink-0 inline-block" />
                                    )}
                                    {/* Unread Green Notification Dot */}
                                    {isUnread ? (
                                      <span className="min-w-[15px] h-[15px] px-1 bg-[#00a884] text-white text-[9px] font-black rounded-full flex items-center justify-center shadow-sm shrink-0 font-sans">
                                        {c.unreadCount}
                                      </span>
                                    ) : null}

                                    {c.statusText === 'Pending payment request' && (
                                      <span className="text-[8.5px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1">
                                        待转账
                                      </span>
                                    )}

                                    {c.hasTag === 'HELP' && (
                                      <span className="text-[8.5px] font-bold text-blue-600 bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 uppercase">
                                        HELP
                                      </span>
                                    )}

                                    {c.hasTag === 'OFFICIAL' && (
                                      <span className="text-[8.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 uppercase">
                                        OFFICIAL
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-10 text-stone-400 text-xs">
                            No active resident chats matching query
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* CONTACTS TAB VIEW */}
                  {chatMenuTab === 'contacts' && (
                    <div className="bg-stone-900 border border-stone-850 rounded-3xl p-4.5 shadow-2xl space-y-3">
                      <h3 className="font-bold text-xs uppercase tracking-wider text-stone-400">Montserrat Directory</h3>
                      
                      <div className="space-y-3.5 divide-y divide-stone-850">
                        <div className="pt-2 flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-[#516F3E] flex items-center justify-center text-xs font-bold font-sans">ES</div>
                            <div>
                              <span className="font-bold text-white text-xs block">Emma Smith</span>
                              <span className="text-[10px] text-stone-400">Salem, Montserrat</span>
                            </div>
                          </div>
                          <button onClick={() => { setActiveContactId('emma'); }} className="px-3 py-1 bg-stone-800 hover:bg-[#C6F53E] hover:text-stone-950 text-xs font-semibold rounded-lg">Chat</button>
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-[#DF5C45] flex items-center justify-center text-xs font-bold font-sans">ML</div>
                            <div>
                              <span className="font-bold text-white text-xs block">Michael Lee</span>
                              <span className="text-[10px] text-stone-400">St. Peter's Sector</span>
                            </div>
                          </div>
                          <button onClick={() => { setActiveContactId('michael'); }} className="px-3 py-1 bg-stone-800 hover:bg-[#C6F53E] hover:text-stone-950 text-xs font-semibold rounded-lg">Chat</button>
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-xs font-bold font-sans text-white">CV</div>
                            <div>
                              <span className="font-bold text-white text-xs block">Carlos Vance</span>
                              <span className="text-[10px] text-stone-400">Kinsale Coastline</span>
                            </div>
                          </div>
                          <button onClick={() => {
                            const cid = 'carlos';
                            setMessagesStore(p => ({ ...p, carlos: [{ id: 'ca1', role: 'assistant', content: "Hey! Let's clean up Salem beach together Saturday.", timestamp: 'Yesterday' }] }));
                            setContacts(p => [...p.filter(x => x.id !== 'carlos'), { id: 'carlos', name: 'Carlos Vance', role: 'Kinsale Coastline Friend', initials: 'CV', avatarBg: 'bg-blue-600', lastMessage: 'Hey! Let\'s clean up Salem beach.', time: 'Yesterday', verified: true }]);
                            setActiveContactId('carlos');
                          }} className="px-3 py-1 bg-stone-800 hover:bg-[#C6F53E] hover:text-stone-950 text-xs font-semibold rounded-lg">Chat</button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* GROUPS TAB VIEW */}
                  {chatMenuTab === 'groups' && (
                    <div onClick={() => setActiveContactId('beach-cleanup')} className="bg-[#F8F9F8] text-stone-950 rounded-3xl p-4.5 shadow-2xl cursor-pointer hover:bg-stone-100 transition-all duration-150">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase">COOP ACTIVE GROUP</span>
                        <span className="text-xs text-stone-400">9:56 AM</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-sky-100 text-sky-800 rounded-xl flex items-center justify-center">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-stone-900">Salem Beach Cleanup Group</h4>
                          <p className="text-[10px] text-stone-500 mt-0.5">Michael, Emma, Carlos, Help Desk and You</p>
                        </div>
                      </div>
                      <p className="text-xs text-stone-600 italic mt-3 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                        "Michael Lee: I've added the taxi contribution of 12.00 MXDC to the split card..."
                      </p>
                    </div>
                  )}

                  {/* GROUP SPLITS SUB PANEL REMOVED AS REQUESTED TO ONLY KEEP CHAT RELATED CONTENT */}
                </>
              ) : (
                <div className="space-y-4.5 animate-fadeIn">
                  {/* WeChat-style Categorized Search Results View */}
                  {(() => {
                    const query = searchQuery.trim().toLowerCase();
                    
                    // Filter contacts (excluding active groups)
                    const matchedContacts = contacts.filter(c => {
                      if (c.id === 'beach-cleanup') return false;
                      return c.name.toLowerCase().includes(query) || 
                             (c.role && c.role.toLowerCase().includes(query)) || 
                             (c.nickname && c.nickname.toLowerCase().includes(query)) ||
                             (c.phone && c.phone.includes(query)) ||
                             (c.midId && c.midId.toLowerCase().includes(query));
                    });

                    // Static groups list + dynamic (like beach-cleanup)
                    const allGroupsList = [
                      {
                        id: 'beach-cleanup',
                        name: 'Salem Beach Cleanup Group',
                        membersCount: 6,
                        membersDesc: 'Michael, Emma, Carlos, Help Desk and You',
                        avatarBg: 'bg-emerald-700'
                      }
                    ];
                    const matchedGroups = allGroupsList.filter(g => 
                      g.name.toLowerCase().includes(query) || g.membersDesc.toLowerCase().includes(query)
                    );

                    // Deeper local history messages text search
                    const matchedChatMessages = Object.entries(messagesStore).map(([cid, msgs]) => {
                      const matchedMsgsInThisChat = (msgs as any[]).filter(m => m.content && m.content.toLowerCase().includes(query));
                      const contact = contacts.find(c => c.id === cid) || 
                                      (cid === 'beach-cleanup' ? { id: 'beach-cleanup', name: 'Salem Beach Cleanup Group', initials: 'SBC', avatarBg: 'bg-emerald-700' } : null);
                      return {
                        contact,
                        matchedMsgs: matchedMsgsInThisChat,
                        count: matchedMsgsInThisChat.length
                      };
                    }).filter(item => item.count > 0 && item.contact);

                    const totalMatches = matchedContacts.length + matchedGroups.length + matchedChatMessages.length;

                    // 1. EMPTY QUERY STATE: Search Portal Interface
                    if (!query) {
                      return (
                        <div className="space-y-4.5 animate-fadeIn select-none">
                          <div className="bg-[#121b22]/55 border border-[#202c33] rounded-[24px] p-6 text-center shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-24 h-24 bg-[#00a884]/5 rounded-full blur-xl pointer-events-none" />
                            
                            <div className="w-11 h-11 bg-[#0E2C24] rounded-full flex items-center justify-center mx-auto mb-3 border border-[#1b4e41]/35">
                              <Search className="w-5 h-5 text-[#C1FC35]" />
                            </div>
                            
                            <h3 className="font-extrabold text-white text-sm tracking-tight">本地搜索模式</h3>
                            <p className="text-[10.5px] text-stone-400 mt-1.5 max-w-[280px] mx-auto font-sans leading-relaxed">
                              能实时在本地检索联系人姓名、账户标识、手机号、群聊标题，以及已读的多行历史聊天记录发言。
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="bg-[#121b22]/40 border border-[#202c33]/85 p-3.5 rounded-2xl flex flex-col items-center justify-center text-center">
                              <Users className="w-4 h-4 text-[#00a884] mb-1.5" />
                              <span className="font-bold text-stone-200 text-xs">搜联系人</span>
                              <span className="text-[9px] text-stone-500 font-sans mt-0.5">按姓名/备注名匹配</span>
                            </div>

                            <div className="bg-[#121b22]/40 border border-[#202c33]/85 p-3.5 rounded-2xl flex flex-col items-center justify-center text-center">
                              <MessageSquare className="w-4 h-4 text-[#00a884] mb-1.5" />
                              <span className="font-bold text-stone-200 text-xs">搜聊天记录</span>
                              <span className="text-[9px] text-stone-500 font-sans mt-0.5">含对话深层文字内容</span>
                            </div>
                          </div>

                          <div className="bg-[#121b22]/40 border border-[#202c33]/60 rounded-2xl p-4.5 space-y-2.5">
                            <h4 className="text-[10px] text-[#849F96] uppercase tracking-widest font-bold">推荐搜索关键词（点击直接搜索）</h4>
                            <div className="flex flex-wrap gap-2 text-xs">
                              {['Emma', 'Henry', 'solar', 'beach'].map((term) => (
                                <button
                                  key={term}
                                  onClick={() => setSearchQuery(term)}
                                  className="px-3 py-1.5 bg-[#121b22] border border-[#202c33]/80 hover:border-[#00a884] text-stone-300 hover:text-[#00c99e] rounded-lg transition-all font-semibold cursor-pointer active:scale-95"
                                >
                                  {term}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // 2. SEARCH HAS RESULTS OR EMPTY RESULTS STATE
                    return (
                      <div className="space-y-4 animate-fadeIn">
                        {/* Summary indicator */}
                        <div className="px-1 text-stone-500 text-[10px] font-mono flex justify-between items-center">
                          <span>正在检索“{searchQuery}”</span>
                          <span>找到 {totalMatches} 条结果</span>
                        </div>

                        {/* Contacts Section */}
                        {matchedContacts.length > 0 && (
                          <div className="bg-[#121b22]/50 border border-[#202c33] rounded-[24px] p-4 shadow-md space-y-2.5">
                            <div className="text-stone-400 text-[11px] font-bold tracking-wider border-b border-[#202c33]/60 pb-1.5 flex justify-between items-center px-1">
                              <span>联系人 ({matchedContacts.length})</span>
                              <Users className="w-3.5 h-3.5 text-[#00a884]" />
                            </div>
                            
                            <div className="divide-y divide-[#202c33]/30">
                              {(showAllMatchedContacts ? matchedContacts : matchedContacts.slice(0, 3)).map((c) => (
                                <div
                                  key={c.id}
                                  onClick={() => {
                                    setActiveContactId(c.id);
                                    setIsSearching(false);
                                  }}
                                  className="flex items-center justify-between cursor-pointer group hover:bg-white/5 py-2.5 px-1 rounded-xl transition-all"
                                >
                                  <div className="flex items-center space-x-3.5 min-w-0">
                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-white tracking-widest text-xs shrink-0 select-none ${c.avatarBg}`}>
                                      {c.initials}
                                    </div>
                                    <div className="min-w-0">
                                      <span className="font-extrabold text-stone-100 text-sm block group-hover:text-[#00c99e] transition-colors truncate">
                                        {highlightText(c.name, searchQuery)}
                                      </span>
                                      <span className="text-[10px] text-stone-500 block truncate font-sans mt-0.5">
                                        {c.midId ? `${c.midId} · ` : ''}{highlightText(c.role || '', searchQuery)}
                                      </span>
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-stone-600 group-hover:text-stone-400" />
                                </div>
                              ))}
                            </div>

                            {matchedContacts.length > 3 && (
                              <button
                                type="button"
                                onClick={() => setShowAllMatchedContacts(!showAllMatchedContacts)}
                                className="w-full text-center py-2 text-xs font-semibold text-[#00a884] hover:text-[#00c99e] transition-colors bg-[#202c33]/30 rounded-xl"
                              >
                                {showAllMatchedContacts ? '收起 ▴' : `更多联系人 (${matchedContacts.length - 3}) ▾`}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Groups Section */}
                        {matchedGroups.length > 0 && (
                          <div className="bg-[#121b22]/50 border border-[#202c33] rounded-[24px] p-4 shadow-md space-y-2.5">
                            <div className="text-stone-400 text-[11px] font-bold tracking-wider border-b border-[#202c33]/60 pb-1.5 flex justify-between items-center px-1">
                              <span>群聊 ({matchedGroups.length})</span>
                              <Users className="w-3.5 h-3.5 text-[#00a884]" />
                            </div>
                            
                            <div className="divide-y divide-[#202c33]/30">
                              {(showAllMatchedGroups ? matchedGroups : matchedGroups.slice(0, 3)).map((g) => (
                                <div
                                  key={g.id}
                                  onClick={() => {
                                    setActiveContactId(g.id);
                                    setIsSearching(false);
                                  }}
                                  className="flex items-center justify-between cursor-pointer group hover:bg-white/5 py-2.5 px-1 rounded-xl transition-all"
                                >
                                  <div className="flex items-center space-x-3.5 min-w-0">
                                    <div className="w-9 h-9 bg-sky-950 text-sky-400 border border-sky-850 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 select-none">
                                      <Users className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <span className="font-extrabold text-stone-100 text-sm block group-hover:text-[#00c99e] transition-colors truncate">
                                        {highlightText(g.name, searchQuery)}
                                      </span>
                                      <span className="text-[10px] text-stone-500 block truncate font-sans mt-0.5">
                                        包含: {highlightText(g.membersDesc, searchQuery)}
                                      </span>
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-stone-600 group-hover:text-stone-400" />
                                </div>
                              ))}
                            </div>

                            {matchedGroups.length > 3 && (
                              <button
                                type="button"
                                onClick={() => setShowAllMatchedGroups(!showAllMatchedGroups)}
                                className="w-full text-center py-2 text-xs font-semibold text-[#00a884] hover:text-[#00c99e] transition-colors bg-[#202c33]/30 rounded-xl"
                              >
                                {showAllMatchedGroups ? '收起 ▴' : `更多群聊 (${matchedGroups.length - 3}) ▾`}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Chat Messages Section */}
                        {matchedChatMessages.length > 0 && (
                          <div className="bg-[#121b22]/50 border border-[#202c33] rounded-[24px] p-4 shadow-md space-y-2.5">
                            <div className="text-stone-400 text-[11px] font-bold tracking-wider border-b border-[#202c33]/60 pb-1.5 flex justify-between items-center px-1">
                              <span>聊天记录 ({matchedChatMessages.length})</span>
                              <MessageSquare className="w-3.5 h-3.5 text-[#00a884]" />
                            </div>
                            
                            <div className="divide-y divide-[#202c33]/30">
                              {(showAllMatchedMessages ? matchedChatMessages : matchedChatMessages.slice(0, 3)).map((item) => {
                                const c = item.contact!;
                                return (
                                  <div
                                    key={c.id}
                                    onClick={() => {
                                      setActiveContactId(c.id);
                                      setIsSearching(false);
                                      setInChatSearchQuery(searchQuery);
                                      setIsInChatSearching(true);
                                    }}
                                    className="flex items-center justify-between cursor-pointer group hover:bg-white/5 py-2.5 px-1 rounded-xl transition-all"
                                  >
                                    <div className="flex items-center space-x-3.5 min-w-0 flex-1">
                                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-white tracking-widest text-xs shrink-0 select-none ${c.avatarBg || 'bg-stone-600'}`}>
                                        {c.initials || c.name.substring(0, 2).toUpperCase()}
                                      </div>
                                      <div className="min-w-0 flex-1 pr-1.5">
                                        <span className="font-extrabold text-stone-100 text-sm block group-hover:text-[#00c99e] transition-colors truncate font-sans">
                                          {c.name}
                                        </span>
                                        
                                        <span className="text-[11px] text-stone-400 block truncate font-sans mt-0.5">
                                          {highlightText(getSmartSnippet(item.matchedMsgs[item.matchedMsgs.length - 1].content, searchQuery), searchQuery)}
                                        </span>
                                        {item.count > 1 && (
                                          <span className="text-[10px] text-[#00c99e] font-semibold block truncate font-sans mt-0.5 bg-[#00a884]/5 px-1.5 py-0.5 rounded border border-[#00a884]/10 inline-block">
                                            另外包含 {item.count - 1} 条相关聊天记录
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    
                                    <div className="shrink-0 text-right flex flex-col items-end space-y-1 ml-2">
                                      {item.count > 1 && (
                                        <span className="text-[9px] px-1.5 py-0.5 bg-[#00a884]/20 text-[#00c99e] rounded-full font-bold">
                                          {item.count}条
                                        </span>
                                      )}
                                      <ChevronRight className="w-4 h-4 text-stone-600 group-hover:text-stone-400" />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {matchedChatMessages.length > 3 && (
                              <button
                                type="button"
                                onClick={() => setShowAllMatchedMessages(!showAllMatchedMessages)}
                                className="w-full text-center py-2 text-xs font-semibold text-[#00a884] hover:text-[#00c99e] transition-colors bg-[#202c33]/30 rounded-xl"
                              >
                                {showAllMatchedMessages ? '收起 ▴' : `更多聊天记录 (${matchedChatMessages.length - 3}) ▾`}
                              </button>
                            )}
                          </div>
                        )}

                        {/* No Matches Block */}
                        {totalMatches === 0 && (
                          <div className="text-center py-12 bg-[#121b22]/30 border border-dashed border-[#202c33]/60 rounded-[24px]">
                            <div className="w-10 h-10 bg-stone-900 rounded-full flex items-center justify-center mx-auto mb-3">
                              <Search className="w-5 h-5 text-stone-600" />
                            </div>
                            <p className="text-stone-400 text-xs font-semibold">没有找到与“{searchQuery}”相关的条目</p>
                            <p className="text-stone-600 text-[10px] mt-1 font-sans">可尝试更换其它关键字检索</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* GROUP SPLITS SUB PANEL REMOVED AS REQUESTED TO ONLY KEEP CHAT RELATED CONTENT */}

            </div>
          )}

          {/* SCREEN 3: ACTIVE CONVERSATION (HIGH-FIDELITY WHATSAPP EXPERIENCE) */}
          {activeTab === 'chat' && activeContactId && (
            <div 
              style={{ bottom: activeKeyboardOffset ? `${activeKeyboardOffset}px` : '0px' }} 
              className="absolute inset-x-0 top-0 bg-[#0b141a] z-45 flex flex-col text-[#e9edef] transition-[bottom] duration-100 ease-out"
            >
              
              {/* CHAT BOX HEADER (WhatsApp Dark Mode style) */}
              <div className="px-3.5 py-2.5 bg-[#202c33] flex justify-between items-center select-none shadow-[0_1px_3px_rgba(0,0,0,0.2)] flex-none">
                <div className="flex items-center space-x-1.5 min-w-0">
                  <button
                    onClick={() => setActiveContactId(null)}
                    type="button"
                    className="p-1 px-1.5 -ml-1 text-[#aebac1] hover:text-white rounded-full hover:bg-white/5 cursor-pointer shrink-0 transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div 
                    onClick={() => setContactInfoId(activeContactId)}
                    className="flex items-center space-x-1.5 min-w-0 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
                  >
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs shrink-0 select-none ${
                      contacts.find(c => c.id === activeContactId)?.avatarBg || 'bg-emerald-800'
                    }`}>
                      {contacts.find(c => c.id === activeContactId)?.initials || '??'}
                    </div>

                    {(() => {
                      const currentCont = contacts.find(c => c.id === activeContactId);
                      return (
                        <div className="min-w-0 pr-2">
                          <h3 className="font-bold text-xs.5 text-white tracking-wide truncate leading-tight flex items-center gap-1.5">
                            <span>{currentCont?.name || 'Salem Resident'}</span>
                            {currentCont?.isMuted && (
                              <VolumeX className="w-3.5 h-3.5 text-[#8696a0]" />
                            )}
                          </h3>
                          <p className="text-[10.5px] text-[#8696a0] truncate leading-tight mt-0.5 font-mono">
                            {currentCont?.midId || getContactMid(currentCont) || 'Resident'}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* WhatsApp toolbar actions (only MoreVertical with rich dropdown containing Search, Mute, Clear, etc.) */}
                <div className="flex items-center space-x-3 text-[#aebac1] shrink-0 relative z-50">
                  <div className="relative">
                    <button 
                      type="button" 
                      onClick={() => setIsChatMenuOpen(!isChatMenuOpen)}
                      className={`p-1.5 hover:text-white transition-colors cursor-pointer rounded-full ${isChatMenuOpen ? 'text-white bg-white/5' : 'text-[#aebac1]'}`}
                    >
                      <MoreVertical className="w-4.5 h-4.5" />
                    </button>

                    {/* Chat vertical dropdown menu */}
                    <AnimatePresence>
                      {isChatMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsChatMenuOpen(false)} />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -5 }}
                            transition={{ duration: 0.12 }}
                            className="absolute right-0 mt-2 w-48 bg-[#233138] border border-[#2f3b43] rounded-xl shadow-2xl py-1.5 z-50 text-xs font-semibold overflow-hidden text-[#e9edef] text-left"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setIsChatMenuOpen(false);
                                const grpName = prompt('Enter community group name/输入新创建的社区组名称:');
                                if (grpName) {
                                  alert(`群组 "${grpName}" 创建成功！`);
                                }
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-[#e9edef]"
                            >
                              <Users className="w-3.5 h-3.5 text-[#00a884]" />
                              <span>新建群组</span>
                            </button>

                            {/* Conditional Add to Contacts */}
                            {contacts.find(c => c.id === activeContactId)?.isStranger && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsChatMenuOpen(false);
                                  const c = contacts.find(item => item.id === activeContactId);
                                  if (c) {
                                    setWeChatAddFlow({
                                      isOpen: true,
                                      contactId: c.id,
                                      contactName: c.name,
                                      remark: c.nickname || c.name,
                                      verificationMsg: `我是${userName}`,
                                      tags: [],
                                      selectedPermission: 'all',
                                      source: 'chat_menu'
                                    });
                                  }
                                }}
                                className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-[#00e676] border-t border-[#2f3b43]"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>添加到联系人</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setIsChatMenuOpen(false);
                                setIsInChatSearching(!isInChatSearching);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-[#e9edef] border-t border-[#2f3b43]"
                            >
                              <Search className="w-3.5 h-3.5 text-[#00a884]" />
                              <span>搜索</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setIsChatMenuOpen(false);
                                // Toggle mute
                                setContacts(prev => prev.map(c => {
                                  if (c.id === activeContactId) {
                                    return {
                                      ...c,
                                      isMuted: !c.isMuted
                                    };
                                  }
                                  return c;
                                }));
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-[#e9edef] border-t border-[#2f3b43]"
                            >
                              <VolumeX className="w-3.5 h-3.5 text-amber-500" />
                              <span>
                                {contacts.find(c => c.id === activeContactId)?.isMuted ? '取消静音' : '静音通知'}
                              </span>
                            </button>

                            {activeContactId === 'sarah' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsChatMenuOpen(false);
                                  setMessagesStore(prev => ({
                                    ...prev,
                                    sarah: [
                                      { 
                                        id: 's1', 
                                        role: 'assistant', 
                                        content: "Hey, can you help split the gardening compost tool costs?", 
                                        timestamp: 'Yesterday',
                                        isRead: true 
                                      },
                                      { 
                                        id: 's2', 
                                        role: 'assistant', 
                                        content: "Payment request: 15.00 MXCD", 
                                        type: 'payment',
                                        timestamp: 'Yesterday',
                                        isRead: true,
                                        isPaid: false
                                      }
                                    ]
                                  }));
                                  setContacts(prev => prev.map(c => {
                                    if (c.id === 'sarah') {
                                      return {
                                        ...c,
                                        lastMessage: "Payment request: 15.00 MXCD",
                                        statusText: "Pending payment request"
                                      };
                                    }
                                    return c;
                                  }));
                                  alert('已成功重置与 Sarah G. 的交易状态为待支付！现在您可以点击“Pay 15.00 MXCD”开始体验全新安全验证支付流程。');
                                }}
                                className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-[#00a884] border-t border-[#2f3b43]"
                              >
                                <RotateCw className="w-3.5 h-3.5" />
                                <span>重置待支付状态</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setIsChatMenuOpen(false);
                                if (confirm('您确定要清空与该联系人的聊天记录吗？清空后将无法恢复。')) {
                                  setMessagesStore(prev => ({
                                    ...prev,
                                    [activeContactId]: []
                                  }));
                                  setContacts(prev => prev.map(c => {
                                    if (c.id === activeContactId) {
                                      return {
                                        ...c,
                                        lastMessage: "聊天记录已清空",
                                        statusText: ""
                                      };
                                    }
                                    return c;
                                  }));
                                }
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#182229] transition-colors flex items-center gap-2 text-rose-400 border-t border-[#2f3b43]"
                            >
                              <Trash className="w-3.5 h-3.5 text-rose-400" />
                              <span>清空聊天</span>
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Secure In-Chat Searching Bar */}
              {isInChatSearching && (
                <div className="bg-[#111b21] px-4 py-2 border-b border-[#2f3b43] flex items-center gap-2 shadow-inner animate-in slide-in-from-top-2 duration-150">
                  <Search className="w-4 h-4 text-[#8696a0]" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="在聊天记录中搜索关键词 / Search messages..."
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    className="flex-1 bg-transparent border-none text-xs text-white focus:outline-none placeholder:text-stone-500 font-sans"
                  />
                  {inChatSearchQuery && (
                    <button 
                      onClick={() => setInChatSearchQuery('')}
                      className="text-[10px] bg-[#2a3942] hover:bg-stone-700 px-2 py-0.5 rounded text-[#8696a0]"
                    >
                      Clear
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      setIsInChatSearching(false);
                      setInChatSearchQuery('');
                    }}
                    className="text-xs text-[#00a884] hover:underline font-bold"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* MESSAGES TRAIL LIST (Subtle vector pattern style background) */}
              <div 
                onClick={handleCloseAllPanels}
                className="flex-1 overflow-y-auto px-4.5 py-4 space-y-4 no-scrollbar flex flex-col cursor-pointer"
                style={{
                  backgroundImage: `radial-gradient(circle at 15% 25%, rgba(174, 186, 193, 0.04) 1px, transparent 1px), radial-gradient(circle at 85% 75%, rgba(0, 168, 132, 0.04) 1px, transparent 1px)`,
                  backgroundSize: '20px 20px',
                  backgroundColor: '#0b141a'
                }}
              >
                
                {/* Secure E2E notice */}
                <div className="text-center py-1.5 select-none w-full flex justify-center">
                  <span className="text-[10px] text-[#8696a0] bg-[#182229] px-3.5 py-1 rounded-[8px] max-w-[90%] border border-[#222d34]/20 shadow-sm leading-tight inline-block shrink-0">
                    🔒 Messages are end-to-end encrypted. No one outside of this chat can read them.
                  </span>
                </div>

                {/* WhatsApp Stranger Security & Safety Tools Card */}
                {(() => {
                  const activeContact = contacts.find(c => c.id === activeContactId);
                  if (!activeContact?.isStranger) return null;
                  return (
                    <div className="mx-auto my-4 max-w-[340px] w-full bg-[#111b21] border border-[#222d34] rounded-2xl p-5 text-center flex flex-col items-center shadow-md select-none animate-in fade-in duration-300 relative z-10">
                      {/* Avatar */}
                      <div 
                        onClick={() => setContactInfoId(activeContactId)}
                        className={`w-16 h-16 rounded-full flex items-center justify-center font-bold text-white text-2xl mb-3 select-none cursor-pointer hover:scale-105 active:scale-95 transition-all ${activeContact?.avatarBg || 'bg-stone-600'}`}
                        title="查看详细资料"
                      >
                        {activeContact?.initials || 'HY'}
                      </div>
                      
                      {/* Phone Number */}
                      <h4 
                        onClick={() => setContactInfoId(activeContactId)}
                        className="text-base font-bold text-white tracking-wide leading-tight cursor-pointer hover:text-[#00e676] transition-colors"
                        title="查看详细资料"
                      >
                        {activeContact?.name}
                      </h4>
                      
                      {/* Nickname */}
                      {activeContact?.nickname && (
                        <p className="text-xs text-[#8696a0] font-medium leading-normal mt-0.5">
                          ~ {activeContact.nickname}
                        </p>
                      )}
                      
                      {/* Metadata description */}
                      <p className="text-[11px] text-[#8696a0] mt-3.5 max-w-[280px] leading-relaxed font-mono">
                        {activeContact?.midId || activeContact?.role || '澳大利亚的电话号码 • 非联系人 • 没有共同群组'}
                      </p>
                      
                      {/* Action buttons side by side */}
                      <div className="grid grid-cols-2 gap-3 w-full mt-5">
                        <button
                          type="button"
                          onClick={() => handleBlockStrangerContact(activeContact.id)}
                          className="flex items-center justify-center gap-1.5 border border-[#ea0038]/30 bg-[#ea0038]/5 hover:bg-[#ea0038]/10 text-[#f85149] rounded-full py-2 px-3 text-xs font-bold transition-all active:scale-95 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>封锁</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setWeChatAddFlow({
                              isOpen: true,
                              contactId: activeContact.id,
                              contactName: activeContact.name,
                              remark: activeContact.nickname || activeContact.name,
                              verificationMsg: `我是${userName}`,
                              tags: [],
                              selectedPermission: 'all',
                              source: 'char_banner'
                            });
                          }}
                          className="flex items-center justify-center gap-1.5 border border-[#00a884]/30 bg-[#00a884]/5 hover:bg-[#00a884]/10 text-[#00e676] rounded-full py-2 px-3 text-xs font-bold transition-all active:scale-95 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>添加</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const rawMessages = messagesStore[activeContactId] || [];
                  const displayedMessages: ChatMessage[] = [];
                  rawMessages.forEach((msg) => {
                    const normalize = (txt: string) => {
                      return txt
                        .toLowerCase()
                        .replace(/[💸❌⚠️]/g, '')
                        .replace(/payment request sent:/g, 'payment request')
                        .replace(/payment request:/g, 'payment request')
                        .replace(/payment sent:/g, 'payment')
                        .replace(/payment received:/g, 'payment')
                        .replace(/received payment:/g, 'payment')
                        .replace(/completed:/g, 'payment')
                        .trim();
                    };

                    const prevDuplicate = displayedMessages.find(d => {
                      const normA = normalize(d.content);
                      const normB = normalize(msg.content);
                      if (normA && normB && normA === normB) {
                        return true;
                      }
                      return d.content === msg.content;
                    });

                    if (!prevDuplicate) {
                      displayedMessages.push(msg);
                    } else {
                      // Prioritize the user role or newer actionable message to handle state updates gracefully
                      if (msg.role === 'user' || msg.content.includes("payment sent") || msg.content.includes("Paid")) {
                        const itemIdx = displayedMessages.indexOf(prevDuplicate);
                        if (itemIdx !== -1) {
                          displayedMessages[itemIdx] = msg;
                        }
                      }
                    }
                  });
                  return displayedMessages.filter(m => {
                    if (!inChatSearchQuery.trim()) return true;
                    return m.content && m.content.toLowerCase().includes(inChatSearchQuery.toLowerCase());
                  });
                })().map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div 
                      key={msg.id || msg.timestamp} 
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'} items-center w-full relative mb-1 shrink-0 gap-2 px-1`}
                    >
                      {isUser && msg.isFailed && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRetryMessage(msg.id);
                          }}
                          className="w-5 h-5 bg-transparent border-0 flex items-center justify-center p-0 cursor-pointer text-red-500 hover:text-red-400 active:scale-95 transition-all outline-none"
                          title="Failed to deliver. Click to retry"
                        >
                          <AlertCircle className="w-5 h-5 animate-pulse" />
                        </button>
                      )}
                      <div 
                        className={`max-w-[82%] relative p-2 px-3 rounded-[12px] shadow-[0_1px_0.5px_rgba(0,0,0,0.18)] text-[13px] leading-relaxed transition-all duration-150 ${
                          isUser 
                            ? 'bg-[#005c4b] text-[#e9edef] rounded-tr-none' 
                            : 'bg-[#202c33] text-[#e9edef] rounded-tl-none'
                        }`}
                      >
                        {/* Custom decorative bubble tail vector */}
                        <div 
                          className={`absolute top-0 w-2.5 h-3 ${
                            isUser ? 'right-[-5px] bg-[#005c4b]' : 'left-[-5px] bg-[#202c33]'
                          }`}
                          style={{
                            clipPath: isUser 
                              ? 'polygon(0 0, 100% 0, 0 100%)' 
                              : 'polygon(0 0, 100% 0, 100% 100%)'
                          }}
                        />

                        {msg.type === 'photo' ? (
                          <div className="space-y-1.5 min-w-[200px] text-left">
                            <div className="rounded-lg overflow-hidden border border-stone-800/20 max-w-[245px] bg-stone-950/40">
                              <img 
                                src={msg.mediaUrl || "https://images.unsplash.com/photo-1621451537084-482c730e370a?w=400&auto=format&fit=crop"} 
                                alt="Shared image" 
                                referrerPolicy="no-referrer"
                                className="w-full max-h-[160px] object-cover cursor-pointer hover:opacity-90 transition-all select-none"
                              />
                            </div>
                            {msg.content && msg.content !== "📷 Sent a photo of work site" && msg.content !== "📷 Here is the document receipt for Montserrat verification" && (
                              <p className="font-sans text-[12.5px] text-[#e9edef] pr-1 leading-normal break-words">
                                {msg.content}
                              </p>
                            )}
                          </div>
                        ) : msg.type === 'voice' ? (
                          <div className="flex items-center gap-2.5 py-1 min-w-[215px] max-w-[260px] select-none text-left">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const playState = !msg.isPlaying;
                                setMessagesStore(prev => {
                                  const updated = { ...prev };
                                  if (activeContactId) {
                                    updated[activeContactId] = (updated[activeContactId] || []).map(m => 
                                      m.id === msg.id ? { ...m, isPlaying: playState } : m
                                    );
                                  }
                                  return updated;
                                });
                                if (playState) {
                                  setTimeout(() => {
                                    setMessagesStore(prev => {
                                      const updated = { ...prev };
                                      if (activeContactId && updated[activeContactId]) {
                                        updated[activeContactId] = updated[activeContactId].map(m => 
                                          m.id === msg.id ? { ...m, isPlaying: false } : m
                                        );
                                      }
                                      return updated;
                                    });
                                  }, 4000);
                                }
                              }}
                              className="w-8.5 h-8.5 rounded-full flex items-center justify-center shrink-0 transition-all bg-[#C6F53E] text-stone-950 cursor-pointer active:scale-90 shadow-sm"
                            >
                              {msg.isPlaying ? (
                                <Pause className="w-4 h-4 fill-stone-950 text-stone-950 animate-pulse" />
                              ) : (
                                <Play className="w-4 h-4 fill-stone-950 text-stone-950 ml-0.5" />
                              )}
                            </button>

                            <div className="flex-1 flex flex-col justify-center min-w-0">
                              <div className="flex items-end gap-[2px] h-5 px-0.5 overflow-hidden">
                                {[20, 40, 60, 25, 12, 50, 70, 80, 40, 18, 30, 55, 75, 45, 20, 28].map((val, idx) => {
                                  const actH = msg.isPlaying ? Math.sin((idx + Date.now()/1000) * 0.9) * 10 + 13 : val * 0.22;
                                  return (
                                    <span 
                                      key={idx} 
                                      className={`w-[2.2px] rounded-full transition-all duration-300 ${
                                        msg.isPlaying ? 'bg-[#C6F53E] opacity-100' : 'bg-stone-500 opacity-60'
                                      }`}
                                      style={{ height: `${Math.max(2.5, actH)}px` }}
                                    />
                                  );
                                })}
                              </div>
                              <div className="flex justify-between items-center text-[9px] text-[#8696a0] mt-1 pr-1">
                                <span className="flex items-center gap-0.5">
                                  <Mic className="text-[#C6F53E] w-2.5 h-2.5" />
                                  {msg.duration || "0:08"}
                                </span>
                                {msg.isPlaying && <span className="text-[#C6F53E] text-[8px] animate-pulse">playing...</span>}
                              </div>
                            </div>
                          </div>
                        ) : msg.type === 'payment' ? (
                          (() => {
                            // Detect Amount
                            let amtStr = "15.00";
                            if (msg.content.includes("50.00")) amtStr = "50.00";
                            else if (msg.content.includes("120.00")) amtStr = "120.00";
                            else if (msg.content.includes("35.00")) amtStr = "35.00";
                            else if (msg.content.includes("40.00")) amtStr = "40.00";
                            else if (msg.content.includes("25.00")) amtStr = "25.00";
                            else if (msg.content.includes("60.00")) amtStr = "60.00";

                            const isUser = msg.role === 'user';
                            const isReq = msg.content.toLowerCase().includes("request");
                            const isDeclined = msg.content.toLowerCase().includes("declined");
                            const isExpired = msg.content.toLowerCase().includes("expired");

                            let cardTitle = "Payment";
                            let statusLabel = "Sent";
                            let statusIcon = <CheckCheck className="w-3.5 h-3.5 text-[#00e676]" />;
                            let statusTextColor = "text-[#00e676]";
                            let isInteractiveRequest = false;

                            if (isDeclined) {
                              cardTitle = "Payment Request Declined";
                              statusLabel = "Declined";
                              statusIcon = <AlertCircle className="w-3.5 h-3.5 text-rose-500" />;
                              statusTextColor = "text-rose-400";
                            } else if (isExpired) {
                              cardTitle = "Payment Request Expired";
                              statusLabel = "Expired";
                              statusIcon = <Clock className="w-3.5 h-3.5 text-[#8696a0]" />;
                              statusTextColor = "text-stone-400";
                            } else if (isReq) {
                              cardTitle = "Payment Request";
                              if (isUser) {
                                // Outgoing Request (我跟别人要钱)
                                cardTitle = "Request Sent";
                                statusLabel = "Request Sent";
                                statusIcon = <Clock className="w-3.5 h-3.5 text-[#8696a0]" />;
                                statusTextColor = "text-[#8696a0]";
                              } else {
                                // Incoming Request (别人跟我要钱)
                                cardTitle = "Payment Request";
                                if (msg.isPaid) {
                                  statusLabel = "Paid";
                                  statusIcon = <CheckCheck className="w-3.5 h-3.5 text-[#00e676]" />;
                                  statusTextColor = "text-[#00e676]";
                                } else {
                                  statusLabel = "Incoming Request";
                                  statusIcon = <Clock className="w-3.5 h-3.5 text-amber-500" />;
                                  statusTextColor = "text-amber-500 animate-pulse";
                                  isInteractiveRequest = true;
                                }
                              }
                            } else {
                              // Direct Payment (转账)
                              if (isUser) {
                                // I sent payment (我给别人转账)
                                cardTitle = "Payment Sent";
                                statusLabel = "Sent";
                                statusIcon = <CheckCheck className="w-3.5 h-3.5 text-[#00e676]" />;
                                statusTextColor = "text-[#00e676]";
                              } else {
                                // Others sent payment/received by me (别人给我转账)
                                cardTitle = "Payment Received";
                                statusLabel = "Received";
                                statusIcon = <CheckCheck className="w-3.5 h-3.5 text-[#00e676]" />;
                                statusTextColor = "text-[#00e676]";
                              }
                            }

                            return (
                              <div className="rounded-xl overflow-hidden my-1 bg-black/15 border border-white/5 p-3.5 shadow-xs min-w-[210px] max-w-[250px] select-none text-left animate-in fade-in-50 duration-200 font-sans">
                                <div className="min-w-0 text-left">
                                  <p className="font-semibold text-[10px] text-[#8696a0] tracking-wider uppercase leading-none mb-1.5">
                                    {cardTitle}
                                  </p>
                                  <p className="text-[19px] font-bold text-[#e1e8eb] tracking-tight leading-none">
                                    {amtStr} <span className="text-[11px] font-medium text-[#8696a0]">MXCD</span>
                                  </p>
                                </div>
                                
                                {isInteractiveRequest && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handlePayIncomingRequest(msg, amtStr);
                                    }}
                                    className="w-full mt-3.5 bg-[#00a884] hover:bg-[#008f70] active:scale-[0.97] transition-all text-[11px] font-bold text-[#111b21] py-1.5 rounded-md cursor-pointer text-center select-none shadow-xs"
                                  >
                                    Pay {amtStr} MXCD
                                  </button>
                                )}

                                <div className="border-t border-white/5 mt-3.5 pt-2.5 flex items-center justify-between text-[11px]">
                                  <span className="text-[9px] text-[#8696a0] font-semibold tracking-wide uppercase leading-none">On-Chain Wallet</span>
                                  <span className={`font-semibold flex items-center gap-1 leading-none ${statusTextColor}`}>
                                    {statusIcon}
                                    <span className="text-[9.5px] uppercase tracking-wide leading-none">{statusLabel}</span>
                                  </span>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="flex flex-col text-left">
                            <p className="whitespace-pre-wrap font-sans break-words select-all leading-normal text-[12.5px]">
                              {msg.content}
                            </p>
                          </div>
                        )}

                        <div className="flex justify-end items-center mt-1 space-x-1 select-none text-[9.5px] text-[#8696a0] text-right">
                          <span>{msg.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Animated Typing Simulator */}
                {isTyping && (
                  <div className="flex justify-start w-full relative mb-1 shrink-0">
                    <div className="max-w-[70%] bg-[#202c33] rounded-[12px] rounded-tl-none p-2.5 px-3.5 shadow-sm text-[12.5px] flex items-center space-x-2">
                      <div className="flex space-x-1 shrink-0 py-1">
                        <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                      <span className="text-[10px] text-[#8696a0] font-sans">typing...</span>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* INPUT AREA CONTAINER (WhatsApp iOS Style keyboard bar) */}
              {contacts.find(c => c.id === activeContactId)?.isBlocked ? (
                <div className="p-4 bg-[#111b21] border-t border-[#222d34] flex flex-col sm:flex-row gap-2.5 items-center justify-center text-center text-xs select-none sticky bottom-0 z-20 shrink-0 w-full bg-[#1c242a]">
                  <span className="text-[#8696a0] font-medium flex items-center justify-center gap-1.5 leading-normal">
                    <Ban className="w-4 h-4 text-[#ea0038] shrink-0" />
                    <span>已封锁此联系人。无法发送或接收消息。</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUnblockStrangerContact(activeContactId)}
                    className="text-[#00e676] hover:text-[#00a884] font-bold underline transition-colors cursor-pointer text-xs leading-none shrink-0"
                  >
                    点击解锁
                  </button>
                </div>
              ) : (
                <div className="p-2.5 bg-[#111b21] flex gap-2 items-center sticky bottom-0 z-20 shrink-0">
                  
                  {/* Custom Action Plus attachment trigger */}
                  <button
                    type="button"
                    title="Shared expense and peer payments"
                    onClick={() => {
                      if (isAttachmentMenuOpen) {
                        setIsAttachmentMenuOpen(false);
                      } else {
                        setIsKeyboardVisible(false);
                        if (chatInputRef.current) {
                          chatInputRef.current.blur();
                        }
                        setIsAttachmentMenuOpen(true);
                      }
                    }}
                    className={`p-2.5 rounded-full active:scale-95 transition-all cursor-pointer shrink-0 ${isAttachmentMenuOpen ? 'bg-[#00a884] text-white' : 'bg-[#202c33] hover:bg-[#2e3b43] text-[#00a884]'}`}
                  >
                    <Plus className="w-5 h-5" />
                  </button>

                  {/* Pill text-input space */}
                  <div className="flex-1 flex items-center bg-[#2a3942] rounded-full px-4 py-2 border border-transparent focus-within:border-stone-700/60 shadow-inner">
                    <input
                      ref={chatInputRef}
                      type="text"
                      placeholder="Type a message..."
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      onFocus={() => {
                        setIsAttachmentMenuOpen(false);
                        setIsKeyboardVisible(true);
                      }}
                      disabled={isTyping}
                      className="flex-1 bg-transparent text-[13px] border-none focus:outline-none placeholder-[#8696a0] font-sans text-[#e9edef] disabled:opacity-50"
                    />
                  </div>

                  {/* WhatsApp Circle Send Green Button */}
                  <button
                    type="submit"
                    onClick={handleSendMessage}
                    disabled={!chatText.trim() || isTyping}
                    className="w-10 h-10 bg-[#00a884] hover:bg-[#00c298] text-white rounded-full flex items-center justify-center cursor-pointer active:scale-95 disabled:bg-[#202c33] disabled:text-[#8696a0] transition-all duration-150 shrink-0"
                  >
                    <Send className="w-4.5 h-4.5" />
                  </button>
                </div>
              )}

              {/* WECHAT STYLE PLUS TAB EXTRA ACTIONS PANEL */}
              {isAttachmentMenuOpen && !contacts.find(c => c.id === activeContactId)?.isBlocked && (
                <div className="bg-[#1f2c34] border-t border-[#2a3942] w-full py-6 px-6 select-none shrink-0 animate-in slide-in-from-bottom duration-200">
                  <div className="grid grid-cols-4 gap-y-5 gap-x-4 max-w-sm mx-auto">
                    {/* 1. Album */}
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="flex flex-col items-center gap-2 group cursor-pointer animate-in fade-in zoom-in-95 duration-100"
                    >
                      <div className="w-14 h-14 bg-[#26353d] active:bg-[#324550] border border-[#2d3a43]/50 rounded-[16px] flex items-center justify-center text-[#e9edef] transition-colors relative shadow-md">
                        <Image className="w-6 h-6 text-[#00a884] group-hover:scale-105 transition-transform" />
                      </div>
                      <span className="text-[11px] text-[#8696a0] font-sans">相册</span>
                    </button>

                    {/* 2. Camera */}
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex flex-col items-center gap-2 group cursor-pointer animate-in fade-in zoom-in-95 duration-100"
                    >
                      <div className="w-14 h-14 bg-[#26353d] active:bg-[#324550] border border-[#2d3a43]/50 rounded-[16px] flex items-center justify-center text-[#e9edef] transition-colors relative shadow-md">
                        <Camera className="w-6 h-6 text-red-500" />
                      </div>
                      <span className="text-[11px] text-[#8696a0] font-sans">拍摄</span>
                    </button>

                    {/* 3. Transfer */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsAttachmentMenuOpen(false);
                        setIsPayModalOpen(true);
                      }}
                      className="flex flex-col items-center gap-2 group cursor-pointer animate-in fade-in zoom-in-95 duration-100"
                    >
                      <div className="w-14 h-14 bg-[#26353d] active:bg-[#324550] border border-[#2d3a43]/50 rounded-[16px] flex items-center justify-center text-[#e9edef] transition-colors relative shadow-md">
                        <Coins className="w-6 h-6 text-[#C6F53E] group-hover:scale-105 transition-transform" />
                      </div>
                      <span className="text-[11px] text-[#8696a0] font-sans">转账</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Hidden file inputs for WeChat actions */}
              <input
                type="file"
                ref={imageInputRef}
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden font-sans text-xs"
              />
              <input
                type="file"
                ref={cameraInputRef}
                accept="image/*"
                capture="environment"
                onChange={handleImageUpload}
                className="hidden font-sans text-xs"
              />

              {/* SIMULATED SOFTWARE KEYBOARD ON DESKTOP */}
              {isKeyboardVisible && !isMobileDevice && (
                <div 
                  style={{ height: '196px' }}
                  className="w-full bg-[#161617] border-t border-[#2d2d2f]/90 z-45 px-1.5 pt-1.5 pb-[15px] select-none flex flex-col justify-start gap-[7px] font-sans text-white animate-in slide-in-from-bottom duration-150 shrink-0"
                  onClick={(e) => {
                    // Prevent panel close when clicking the simulated keys
                    e.stopPropagation();
                  }}
                >
                  {keyboardLayoutMode === 'abc' ? (
                    <div className="flex flex-col gap-[7px] w-full">
                      {/* Row 1 */}
                      <div className="flex justify-center gap-[5.5px]">
                        {["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"].map((key) => {
                          const val = isShiftActive ? key.toUpperCase() : key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setChatText(prev => prev + val)}
                              className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>

                      {/* Row 2 */}
                      <div className="flex justify-center gap-[5.5px] px-3">
                        {["a", "s", "d", "f", "g", "h", "j", "k", "l"].map((key) => {
                          const val = isShiftActive ? key.toUpperCase() : key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setChatText(prev => prev + val)}
                              className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>

                      {/* Row 3 */}
                      <div className="flex justify-between gap-[5.5px] px-0.5">
                        {/* SHIFT */}
                        <button
                          type="button"
                          onClick={() => setIsShiftActive(!isShiftActive)}
                          className={`w-[40px] h-[39px] rounded-[5px] flex items-center justify-center cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none font-medium active:scale-95 transition-all outline-none ${
                            isShiftActive ? 'bg-white text-stone-950 font-bold' : 'bg-[#1c1c1e] text-[#e9edef] active:bg-[#313132]'
                          }`}
                        >
                          ⇧
                        </button>
                        <div className="flex-1 flex justify-center gap-[5.5px] max-w-[260px]">
                          {["z", "x", "c", "v", "b", "n", "m"].map((key) => {
                            const val = isShiftActive ? key.toUpperCase() : key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setChatText(prev => prev + val)}
                                className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                        {/* BACKSPACE */}
                        <button
                          type="button"
                          onClick={() => setChatText(prev => prev.slice(0, -1))}
                          className="w-[40px] h-[39px] bg-[#1c1c1e] active:bg-[#313132] text-[#e9edef] rounded-[5px] flex items-center justify-center cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none active:scale-95 transition-all outline-none"
                        >
                          ⌫
                        </button>
                      </div>

                      {/* Row 4 */}
                      <div className="flex justify-between gap-[6px] px-0.5 mt-0.5">
                        <button
                          type="button"
                          onClick={() => setKeyboardLayoutMode('123')}
                          className="w-[46px] h-[39px] bg-[#1c1c1e] active:bg-[#313132] rounded-[5px] flex items-center justify-center font-normal text-xs cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-[#e9edef] active:scale-95 transition-all outline-none"
                        >
                          123
                        </button>
                        {/* Space */}
                        <button
                          type="button"
                          onClick={() => setChatText(prev => prev + " ")}
                          className="flex-1 h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[15px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                        >
                          space
                        </button>
                        {/* Return/Send */}
                        <button
                          type="button"
                          onClick={() => {
                            if (chatText.trim()) {
                              handleSendMessage();
                            }
                          }}
                          className="w-[62px] h-[39px] bg-[#00a884] active:bg-[#00c298] text-white rounded-[5px] flex items-center justify-center font-semibold text-[13px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none active:scale-95 transition-all outline-none"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-[7px] w-full">
                      {/* Numeric row 1 */}
                      <div className="flex justify-center gap-[5.5px]">
                        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setChatText(prev => prev + key)}
                            className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                          >
                            {key}
                          </button>
                        ))}
                      </div>

                      {/* Numeric row 2 */}
                      <div className="flex justify-center gap-[5.5px]">
                        {["-", "/", ":", ";", "(", ")", "$", "&", "@", '"'].map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setChatText(prev => prev + key)}
                            className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                          >
                            {key}
                          </button>
                        ))}
                      </div>

                      {/* Numeric row 3 */}
                      <div className="flex justify-between gap-[5.5px] px-0.5">
                        <button
                          type="button"
                          onClick={() => setKeyboardLayoutMode('abc')}
                          className="w-[40px] h-[39px] bg-[#1c1c1e] active:bg-[#313132] rounded-[5px] flex items-center justify-center font-normal text-xs cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-[#e9edef] active:scale-95 transition-all outline-none"
                        >
                          #+=
                        </button>
                        <div className="flex-1 flex justify-center gap-[5.5px] max-w-[260px]">
                          {[".", ",", "?", "!", "'", "_", "~"].map((key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setChatText(prev => prev + key)}
                              className="flex-1 max-w-[36px] h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[16px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                            >
                              {key}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setChatText(prev => prev.slice(0, -1))}
                          className="w-[40px] h-[39px] bg-[#1c1c1e] active:bg-[#313132] text-[#e9edef] rounded-[5px] flex items-center justify-center cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none active:scale-95 transition-all outline-none"
                        >
                          ⌫
                        </button>
                      </div>

                      {/* Numeric row 4 */}
                      <div className="flex justify-between gap-[6px] px-0.5 mt-0.5">
                        <button
                          type="button"
                          onClick={() => setKeyboardLayoutMode('abc')}
                          className="w-[46px] h-[39px] bg-[#1c1c1e] active:bg-[#313132] rounded-[5px] flex items-center justify-center font-normal text-xs cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-[#e9edef] active:scale-95 transition-all outline-none"
                        >
                          ABC
                        </button>
                        <button
                          type="button"
                          onClick={() => setChatText(prev => prev + " ")}
                          className="flex-1 h-[39px] bg-[#313132] active:bg-[#48484a] rounded-[5px] flex items-center justify-center font-normal text-[15px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none text-white active:scale-95 transition-all outline-none"
                        >
                          space
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (chatText.trim()) {
                              handleSendMessage();
                            }
                          }}
                          className="w-[62px] h-[39px] bg-[#00a884] active:bg-[#00c298] text-white rounded-[5px] flex items-center justify-center font-semibold text-[13px] cursor-pointer shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] select-none active:scale-95 transition-all outline-none"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* SCREEN 4: WALLET PAGE WITH INTERACTIVE MXCD OPTIONS */}
          {activeTab === 'wallet' && (
            <div className="p-4 pt-1 pb-6 space-y-4">
              
              <div className="py-2 flex justify-between items-center select-none">
                <div>
                  <h1 className="text-white font-extrabold text-lg tracking-tight">Montserrat Resident Wallet</h1>
                  <p className="text-[10px] text-stone-400">Regulated via ECCB Unified Ledger</p>
                </div>
                <Coins className="w-6 h-6 text-[#C6F53E]" />
              </div>

              {/* BALANCE CARD COMPONENT */}
              <div className="bg-gradient-to-tr from-emerald-950 to-[#0e2c24] border border-[#164337] rounded-3xl p-5 relative overflow-hidden">
                <div className="absolute right-3 top-3 px-2 py-0.5 bg-emerald-900/50 border border-emerald-500/30 rounded text-[9px] font-bold text-[#C6F53E]">ECCB COOP PASS</div>
                <span className="text-[10px] text-stone-400 uppercase font-mono tracking-wider block">ACCOUNT RECONCILIATION</span>
                
                <h2 className="text-4xl font-extrabold text-white mt-1 leading-none tracking-tight font-serif">
                  {userBalance.toFixed(2)} <span className="text-[#C6F53E] text-sm font-sans font-medium">MXCD</span>
                </h2>
                <div className="flex gap-4 mt-4 pt-4 border-t border-emerald-900/40 text-xs">
                  <div>
                    <span className="text-stone-500 block text-[9.5px] uppercase">Uncleared Bills</span>
                    <span className="font-bold text-white">48.00 MXCD</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block text-[9.5px] uppercase">Welfare Status</span>
                    <span className="font-bold text-emerald-400">ACTIVE CREDIT</span>
                  </div>
                </div>
              </div>

              {/* QUICK TRANSFERS COLUMN GRID */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setIsPayModalOpen(true)}
                  className="py-3 bg-stone-900 hover:bg-stone-850 rounded-2xl text-stone-200 border border-stone-850 flex items-center justify-center gap-2 font-bold text-xs"
                >
                  <ArrowUpRight className="w-4 h-4 text-[#C6F53E]" />
                  Send Instant MXCD
                </button>
                <button
                  onClick={() => setIsSplitRequestOpen(true)}
                  className="py-3 bg-stone-900 hover:bg-stone-850 rounded-2xl text-stone-200 border border-stone-850 flex items-center justify-center gap-2 font-bold text-xs"
                >
                  <Users className="w-4 h-4 text-sky-400" />
                  Request Split Expense
                </button>
              </div>

              {/* RECONCILED TRANSACTION HISTORY LOGS */}
              <div className="space-y-3">
                <div className="flex justify-between items-center select-none">
                  <h3 className="text-xs font-bold uppercase text-stone-400 tracking-wider">Transaction History</h3>
                  <span className="text-[10px] text-[#C6F53E] hover:underline cursor-pointer">Export Ledger CSV</span>
                </div>

                <div className="space-y-2.5">
                  {transactions.map((t) => (
                    <div key={t.id} className="bg-stone-900/80 border border-stone-850 p-3 rounded-2xl flex justify-between items-center gap-2 relative">
                      <div className="flex items-center space-x-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          t.type === 'in' 
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' 
                            : 'bg-stone-950 text-stone-400 border border-stone-850'
                        }`}>
                          {t.type === 'in' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div>
                          <span className="font-semibold text-xs text-white block">{t.title}</span>
                          <span className="text-[9px] text-stone-500 block">{t.timestamp} · {t.category}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`text-[13px] font-bold font-mono tracking-tight block ${
                          t.type === 'in' ? 'text-[#C6F53E]' : 'text-stone-300'
                        }`}>
                          {t.type === 'in' ? '+' : '-'}{t.amount.toFixed(2)} MXCD
                        </span>
                        <span className="text-[8px] text-stone-500 uppercase block tracking-wider font-semibold">{t.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* SCREEN 5: CREDENTIAL PASS OR NATIONAL SECURITY CARD */}
          {activeTab === 'credentials' && (
            <div className="p-4 pt-1 pb-6 space-y-4">
              
              <div className="py-2 select-none">
                <h1 className="text-white font-extrabold text-lg tracking-tight">Montserrat Resident ID</h1>
                <p className="text-[10px] text-stone-400">ECCB Digital Cryptographic Pass Holder</p>
              </div>

              {/* ID VISUAL GLASS DECK WALLET */}
              <div className="bg-gradient-to-tr from-stone-900 via-[#102C23] to-[#1E3B30] border border-emerald-800/40 rounded-3xl p-5 shadow-2xl relative overflow-hidden text-xs">
                {/* Chip decoration */}
                <div className="absolute right-5 top-5 w-11 h-9 bg-gradient-to-br from-amber-400 to-amber-600 rounded-lg opacity-85 border border-amber-300 shadow flex items-center justify-center">
                  <span className="text-[8px] text-amber-950 font-bold uppercase tracking-widest font-mono">SECURE</span>
                </div>

                <h3 className="text-emerald-400 font-extrabold tracking-widest uppercase text-[10px] block font-mono">MONTSERRAT NATIONAL REGISTRY</h3>
                
                <div className="flex items-center space-x-3 mt-4">
                  <div className="w-16 h-16 rounded-xl border border-emerald-500/30 overflow-hidden bg-stone-950 shrink-0 shadow-inner">
                    {/* Simulated avatar photo */}
                    <img 
                      src={`https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80`}
                      alt="Resident Photo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="text-[9px] text-stone-400 block uppercase font-mono">Resident Name</span>
                    <span className="text-sm font-bold text-white block">{userName}</span>
                    <span className="text-[9px] bg-emerald-950 text-[#C6F53E] px-2 py-0.5 rounded font-mono font-bold mt-1 inline-block border border-emerald-500/20">PASSPORT: MS-89102-AD</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-emerald-900/30 font-mono text-[9.5px]">
                  <div>
                    <span className="text-stone-500 block uppercase">ISSUE REGULATOR </span>
                    <span className="font-bold text-white">EAST CARIBBEAN CENTRAL</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block uppercase">STATUS STATUS</span>
                    <span className="font-extrabold text-[#C6F53E]">VERIFIED LOCAL</span>
                  </div>
                </div>

                {/* Secure bottom barcode representation */}
                <div className="w-full h-8 mt-5 bg-white rounded flex flex-col justify-end p-1 select-none shadow border border-stone-200">
                  <div className="flex gap-0.5 h-full items-stretch">
                    <span className="bg-stone-950 w-1 inline-block" />
                    <span className="bg-stone-950 w-2.5 inline-block" />
                    <span className="bg-stone-950 w-0.5 inline-block" />
                    <span className="bg-stone-950 w-1.5 inline-block" />
                    <span className="bg-stone-950 w-3 inline-block" />
                    <span className="bg-stone-950 w-0.5 inline-block" />
                    <span className="bg-stone-950 w-2 inline-block" />
                    <span className="bg-stone-950 w-1 inline-block" />
                    <span className="bg-stone-950 w-0.5 inline-block" />
                    <span className="bg-stone-950 w-2 inline-block" />
                    <span className="bg-stone-950 w-1.5 inline-block" />
                    <span className="bg-stone-950 w-3 inline-block" />
                    <span className="bg-stone-950 w-0.5 inline-block" />
                  </div>
                </div>

              </div>

              {/* LIST OF VERIFIABLE PROFILES */}
              <div className="space-y-2.5 text-xs">
                <h3 className="font-bold text-stone-400 uppercase tracking-wider text-[10px]">Verified Credentials Portfolio</h3>
                
                <div className="bg-stone-900/85 border border-stone-850 p-4 rounded-2xl space-y-2 relative">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-white">Salem Beach Volunteer Badge</h4>
                    <span className="text-[9px] text-[#C6F53E] bg-[#1a2d1d] font-bold px-2 py-0.5 rounded border border-emerald-500/10">Active Badge</span>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Licensed to register group expense splits, submit beach collection progress grids, and request local payouts.
                  </p>
                </div>

                <div className="bg-stone-900/85 border border-stone-850 p-4 rounded-2xl space-y-2 relative">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-white">St. Peter's Community Transit Pass</h4>
                    <span className="text-[9px] text-stone-500 bg-stone-950 font-bold px-2 py-0.5 rounded">Renew Next Month</span>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Provides 25% taxi rebate for shared commutes between Salem Beach and St. Peter's Sector.
                  </p>
                </div>
              </div>

            </div>
          )}

          {/* SCREEN 6: USER SETTINGS */}
          {activeTab === 'settings' && (
            <div className="p-4 pt-1 pb-6 space-y-4">
              
              <div className="py-2 select-none">
                <h1 className="text-white font-extrabold text-lg tracking-tight">System Settings</h1>
                <p className="text-[10px] text-stone-400">Configure Montserrat local pass parameters</p>
              </div>

              {/* PROFILE CONTROL FORM */}
              <div className="bg-stone-900/80 border border-stone-850 p-4 rounded-2xl space-y-4">
                <h3 className="font-bold text-xs uppercase text-stone-400 tracking-wider">Configure Resident Profile Target</h3>
                
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    <label className="text-[10px] text-stone-400 block font-mono">FULL RESIDENT NAME</label>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      className="w-full bg-stone-950 px-3 py-2 text-xs rounded-lg border border-stone-850 focus:border-[#C6F53E] focus:outline-none text-white font-medium"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[10px] text-stone-400 block font-mono">MID ID (Meridian Decentralized Identity)</label>
                    <input
                      type="text"
                      value={userMidId}
                      onChange={(e) => setUserMidId(e.target.value)}
                      className="w-full bg-stone-950 px-3 py-2 text-xs rounded-lg border border-stone-850 focus:border-[#C6F53E] focus:outline-none text-white font-mono font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1 text-[11px]">
                  <div>
                    <span className="text-stone-500 text-[9px] block">LOCAL WALLET NODE</span>
                    <span className="font-bold text-white font-mono uppercase">MS-SALEM-09B</span>
                  </div>
                  <div>
                    <span className="text-stone-500 text-[9px] block">LEDGER VERSION</span>
                    <span className="font-bold text-white font-mono">ECCD v2.4.0</span>
                  </div>
                </div>
              </div>

              {/* ECD / MXCD EXCHANGE RATE CALCULATOR SHEET */}
              <div className="bg-stone-900/80 border border-stone-850 p-4 rounded-2xl space-y-3">
                <h3 className="font-bold text-xs uppercase text-stone-400 tracking-wider">Currency Exchange Reference</h3>
                
                <div className="space-y-2 text-xs text-stone-300">
                  <div className="flex justify-between items-center py-1 border-b border-stone-850/40">
                    <span>1.00 USD (United States Dollar)</span>
                    <span className="font-bold text-[#C6F53E]">2.70 MXCD (fixed)</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-[#122822]/40">
                    <span>1.00 ECD (East Caribbean Dollar)</span>
                    <span className="font-bold text-[#C1FC35]">1.00 MXCD (par)</span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span>100.00 EUR (Euro standard)</span>
                    <span className="font-bold text-[#C1FC35]">292.40 MXCD</span>
                  </div>
                </div>
              </div>

              {/* CLEAR LOCAL CACHE */}
              <button
                type="button"
                onClick={() => {
                  if (confirm('Revert database to original Montserrat preset values?')) {
                    localStorage.clear();
                    window.location.reload();
                  }
                }}
                className="w-full py-3 border border-red-900/40 bg-red-950/20 text-red-500 rounded-2xl hover:bg-red-950/40 text-xs font-bold transition-all"
              >
                Reset App Cache Layout
              </button>

            </div>
          )}

          {/* Dedicated Contact Info Screen Layer (WhatsApp Style as requested) */}
          <AnimatePresence>
            {contactInfoId && (() => {
              const contact = contacts.find(c => c.id === contactInfoId);
              if (!contact) return null;
              const contactMid = getContactMid(contact);
              return (
                <motion.div
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="absolute inset-0 bg-[#0b141a] z-55 flex flex-col font-sans"
                >
                  {/* Header */}
                  <div className="h-14 bg-[#121b22] px-4 flex items-center justify-between border-b border-[#222d34]/60 flex-none select-none">
                    <div className="flex items-center space-x-4">
                      <button 
                        onClick={() => setContactInfoId(null)}
                        type="button"
                        className="p-1 hover:bg-[#202c33] rounded-full text-stone-300 transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5 text-white" />
                      </button>
                      <span className="font-bold text-base text-[#e9edef]">详细资料</span>
                    </div>
                    <button type="button" className="p-1.5 text-stone-300 hover:text-white rounded-full hover:bg-white/5 transition-colors">
                      <MoreVertical className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Content Area */}
                  <div className="flex-1 overflow-y-auto no-scrollbar pb-24 flex flex-col bg-[#0b141a]">
                    
                    {/* Huge Avatar */}
                    <div className="flex flex-col items-center mt-7">
                      <div className={`w-24 h-24 rounded-full ${contact.avatarBg || 'bg-emerald-800'} flex items-center justify-center font-extrabold text-white text-3.5xl shadow-xl border border-white/5`}>
                        {contact.initials || '??'}
                      </div>
                      
                      {/* Name */}
                      <h2 className="text-[#e9edef] font-extrabold text-xl mt-4 tracking-wide text-center">
                        {contact.name}
                      </h2>
                      
                      {/* Main Identity: MID display instead of Phone */}
                      <div className="mt-1 flex flex-col items-center">
                        <span className="text-[10px] text-stone-500 uppercase font-bold tracking-widest">Meridian ID</span>
                        <span className="text-[#00e676] font-mono font-bold text-base select-all tracking-wider">
                          {contactMid}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons Section (保留语音，视频2个大按钮) */}
                    <div className="flex justify-center gap-6 mt-6 px-4">
                      {/* Voice Button */}
                      <button
                        type="button"
                        onClick={() => alert(`正在通过端对端加密通道发起安全语音呼叫...\n呼叫对象: ${contact.name}\n协议: Meridian Quantum KEX`)}
                        className="border border-[#202c33] bg-[#121b22]/50 hover:bg-[#1f2c34]/50 rounded-[16px] py-3.5 px-6 flex flex-col items-center gap-1.5 cursor-pointer hover:border-[#00a67e]/40 transition-all w-[115px] shadow-sm group active:scale-95"
                      >
                        <Phone className="w-5 h-5 text-[#00a884] group-hover:scale-105 transition-transform" />
                        <span className="text-[#00a884] text-[11px] font-bold">语音</span>
                      </button>

                      {/* Video Button */}
                      <button
                        type="button"
                        onClick={() => alert(`正在通过去中心化专用链路发起多维视频通话...\n呼叫对象: ${contact.name}\n保密级别: 最高级安全加固`)}
                        className="border border-[#202c33] bg-[#121b22]/50 hover:bg-[#1f2c34]/50 rounded-[16px] py-3.5 px-6 flex flex-col items-center gap-1.5 cursor-pointer hover:border-[#00a67e]/40 transition-all w-[115px] shadow-sm group active:scale-95"
                      >
                        <Video className="w-5 h-5 text-[#00a884] group-hover:scale-105 transition-transform" />
                        <span className="text-[#00a884] text-[11px] font-bold">视频</span>
                      </button>
                    </div>

                    {/* WhatsApp-Style List Menus */}
                    <div className="mt-8 px-4.5 space-y-3 select-none">
                      
                      {/* Menu Item: 与***建立群组 */}
                      <button
                        type="button"
                        onClick={() => {
                          const grpName = prompt(`与 ~ ${contact.name} 建立群组\n请输入新创建的群组名称:`);
                          if (grpName) {
                            alert(`群组 "${grpName}" 在 Meridian DID 公链网络中部署成功！`);
                          }
                        }}
                        className="w-full flex items-center space-x-3.5 px-4.5 py-4 bg-[#121b22]/80 hover:bg-[#1d2a32] border border-[#202c33]/40 rounded-2xl transition-all cursor-pointer text-left shadow-sm group active:scale-[0.99]"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center text-stone-400 group-hover:text-[#00e676] transition-colors font-sans">
                          <Users className="w-4 h-4 text-[#00a884]" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[#e9edef] font-semibold text-xs.5 block">与 ~ {contact.name} 建立群组</span>
                          <span className="text-[10px] text-stone-500">创建端对端群组身份</span>
                        </div>
                      </button>

                      {/* Menu Item: 添加到群组 */}
                      <button
                        type="button"
                        onClick={() => {
                          alert(`已调起公链群组列表。已成功将 ${contact.name} 邀请至您的去中心化自治群组中。`);
                        }}
                        className="w-full flex items-center space-x-3.5 px-4.5 py-4 bg-[#121b22]/80 hover:bg-[#1d2a32] border border-[#202c33]/40 rounded-2xl transition-all cursor-pointer text-left shadow-sm group active:scale-[0.99]"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center text-stone-400 group-hover:text-[#00e676] transition-colors font-sans">
                          <UserPlus className="w-4 h-4 text-[#00a884]" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[#e9edef] font-semibold text-xs.5 block">添加到群组</span>
                          <span className="text-[10px] text-stone-500">将此联系人 add 至您的社区群组</span>
                        </div>
                      </button>

                      {/* Menu Item: 清空聊天 */}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`确定要清空与“${contact.name}”的所有加密聊天记录吗？清空操作是物理抹除，不可逆转。`)) {
                            setMessagesStore(prev => ({
                              ...prev,
                              [contact.id]: []
                            }));
                            alert("已安全清除本地节点的所有缓存聊天记录。");
                          }
                        }}
                        className="w-full flex items-center space-x-3.5 px-4.5 py-4 bg-[#121b22]/80 hover:bg-[#1d2a32] border border-[#202c33]/40 rounded-2xl transition-all cursor-pointer text-left shadow-sm group active:scale-[0.99]"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center text-stone-400 group-hover:text-[#e53935] transition-colors font-sans">
                          <Trash className="w-4 h-4 text-stone-400" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[#e9edef] font-semibold text-xs.5 block">清空聊天</span>
                          <span className="text-[10px] text-stone-500">擦除本地会话记录</span>
                        </div>
                      </button>

                      {/* Menu Item: 封锁*** */}
                      <button
                        type="button"
                        onClick={() => {
                          if (contact.isBlocked) {
                            handleUnblockStrangerContact(contact.id);
                            alert(`已取消对 ${contact.name} 的封锁。`);
                          } else {
                            handleBlockStrangerContact(contact.id);
                            alert(`已对 ${contact.name} 发起安全隔离，该账号将被阻断通信。`);
                          }
                        }}
                        className="w-full flex items-center space-x-3.5 px-4.5 py-4 bg-[#121b22]/80 hover:bg-[#1d2a32] border border-[#202c33]/40 rounded-2xl transition-all cursor-pointer text-left shadow-sm group active:scale-[0.99]"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center text-[#e53935]/80 font-sans">
                          <Ban className="w-4 h-4 text-[#e53935]" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[#e53935] font-semibold text-xs.5 block">
                            {contact.isBlocked ? `解封 ${contact.name}` : `封锁 ${contact.name}`}
                          </span>
                          <span className="text-[10px] text-stone-500">
                            {contact.isBlocked ? '允许接收该成员的消息' : '屏蔽一切该节点的点对点数据包'}
                          </span>
                        </div>
                      </button>

                      {/* Menu Item: 举报*** */}
                      <button
                        type="button"
                        onClick={() => {
                          alert("已接收举报请求。Meridian 安全联合共识委员会将对该账号的链上行为 and 验证状态进行综合审计。已自动部署防欺诈会话隔离特征。");
                        }}
                        className="w-full flex items-center space-x-3.5 px-4.5 py-4 bg-[#121b22]/80 hover:bg-[#1d2a32] border border-[#202c33]/40 rounded-2xl transition-all cursor-pointer text-left shadow-sm group active:scale-[0.99]"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center text-[#e53935]/80 font-sans">
                          <AlertTriangle className="w-4 h-4 text-[#e53935]" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[#e53935] font-semibold text-xs.5 block">举报 ~ {contact.name}</span>
                          <span className="text-[10px] text-stone-500">上报该节点的恶意或违规行为</span>
                        </div>
                      </button>

                    </div>

                  </div>

                  {/* Sticky 置底 "添加好友" 按钮 */}
                  <div className="sticky bottom-0 inset-x-0 p-5 bg-[#121b22]/95 border-t border-[#222d34]/60 backdrop-blur-md flex-none z-50">
                    {contact.isStranger ? (
                      <button
                        type="button"
                        onClick={() => {
                          setWeChatAddFlow({
                            isOpen: true,
                            contactId: contact.id,
                            contactName: contact.name,
                            remark: contact.nickname || contact.name,
                            verificationMsg: `我是${userName}`,
                            tags: [],
                            selectedPermission: 'all',
                            source: 'profile'
                          });
                          setContactInfoId(null); // Close the side details drawer so we see the overlay!
                        }}
                        className="w-full py-3.5 bg-[#00a884] hover:bg-[#00c99e] text-[#0b141a] font-extrabold text-xs.5 tracking-wider rounded-xl transition-all cursor-pointer text-center select-none shadow-md flex items-center justify-center gap-1.5 active:scale-95"
                      >
                        <UserPlus className="w-4.5 h-4.5" />
                        添加到联系人
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full py-3.5 bg-[#202c33]/80 border border-[#2d3a42]/30 text-[#8696a0] font-extrabold text-xs.5 tracking-wider rounded-xl cursor-default text-center select-none flex items-center justify-center gap-1.5"
                      >
                        <CheckCheck className="w-4.5 h-4.5 text-[#00a884]" />
                        已是联系人
                      </button>
                    )}
                  </div>

                </motion.div>
              );
            })()}
          </AnimatePresence>

        </div>

        {/* BOTTOM GLOBAL ROUTER NAVIGATION BAR */}
        {!(activeTab === 'chat' && activeContactId) && 
         !isSplitDetailOpen && 
         !isPayModalOpen && 
         !isSplitRequestOpen && 
         !isScannerOpen && 
         !isAddContactOpen && 
         !isQrCodeScreenOpen && (
          <nav className="w-full py-3 px-4 bg-[#051410] border-t border-[#09221C] flex justify-between items-center select-none z-30 shadow-[0_-5px_20px_rgba(5,20,16,0.9)] flex-none">
            
            <button
              type="button"
              onClick={() => { setActiveTab('home'); setActiveContactId(null); }}
              className={`flex flex-col items-center justify-center cursor-pointer relative ${
                activeTab === 'home' ? 'text-white font-bold' : 'text-[#5E7972] hover:text-stone-300'
              }`}
            >
              <Home className="w-[18px] h-[18px] mb-1" />
              <span className="text-[10px]">Home</span>
            </button>

            {/* CHAT TAB HIGHLIGHT WITH GLOW CAPSULE (MATCHES ALIPAY/WECHAT TAB FOCUS DESIGN IN SCREENSHOT) */}
            <button
              type="button"
              onClick={() => { setActiveTab('chat'); }}
              className="flex flex-col items-center justify-center cursor-pointer relative group"
            >
              {activeTab === 'chat' ? (
                <div className="flex flex-col items-center justify-center">
                  <div className="px-5 py-2.5 bg-[#C6F53E] text-stone-950 rounded-[22px] flex items-center justify-center shadow-[0_0_12px_rgba(198,245,62,0.35)] relative scale-105 transition-transform">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <span className="text-[9px] text-[#C6F53E] font-bold mt-1 uppercase tracking-wider">Chat</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-[#5E7972] hover:text-stone-300">
                  <MessageSquare className="w-[18px] h-[18px] mb-1" />
                  <span className="text-[10px]">Chat</span>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('wallet'); setActiveContactId(null); }}
              className={`flex flex-col items-center justify-center cursor-pointer relative ${
                activeTab === 'wallet' ? 'text-white font-bold' : 'text-[#5E7972] hover:text-stone-300'
              }`}
            >
              <Wallet className="w-[18px] h-[18px] mb-1" />
              <span className="text-[10px]">Wallet</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('credentials'); setActiveContactId(null); }}
              className={`flex flex-col items-center justify-center cursor-pointer relative ${
                activeTab === 'credentials' ? 'text-white font-bold' : 'text-[#5E7972] hover:text-stone-300'
              }`}
            >
              <CreditCard className="w-[18px] h-[18px] mb-1" />
              <span className="text-[10px]">Credentials</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('settings'); setActiveContactId(null); }}
              className={`flex flex-col items-center justify-center cursor-pointer relative ${
                activeTab === 'settings' ? 'text-white font-bold' : 'text-[#5E7972] hover:text-stone-300'
              }`}
            >
              <Settings className="w-[18px] h-[18px] mb-1" />
              <span className="text-[10px]">Settings</span>
            </button>

          </nav>
        )}

        {/* MODAL 1: SALEM BEACH CLEANUP SPLIT BILLS VIEW */}
        <AnimatePresence>
          {isSplitDetailOpen && (
            <div className="absolute top-[38px] inset-x-0 bottom-0 bg-black/75 backdrop-blur-sm z-50 flex items-end justify-center">
              <motion.div 
                initial={{ y: 200, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 200, opacity: 0 }}
                transition={{ type: 'spring', damping: 25 }}
                className="w-full bg-[#FAFAFA] text-stone-900 rounded-t-[32px] p-5 pb-8 max-h-[92%] overflow-y-auto no-scrollbar"
              >
                
                {/* Header title */}
                <div className="flex justify-between items-center pb-3 mb-4 border-b border-stone-200">
                  <div className="flex items-center space-x-2">
                    <Users className="w-5 h-5 text-blue-600" />
                    <h3 className="font-extrabold text-sm tracking-tight text-stone-900">Salem Beach Cleanup Splits</h3>
                  </div>
                  <button 
                    onClick={() => setIsSplitDetailOpen(false)}
                    className="p-1 px-3 bg-stone-100 hover:bg-stone-200 rounded-full font-bold text-xs"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-4">
                  
                  {/* Ledger Metrics */}
                  <div className="bg-gradient-to-tr from-[#1B342A] to-[#0A1F18] text-white p-5 rounded-3xl relative overflow-hidden">
                    <span className="text-[9.5px] uppercase tracking-wider text-emerald-400 font-bold block">Consolidated Cleanup Pool</span>
                    
                    <div className="flex justify-between items-end mt-2">
                      <div>
                        <span className="text-[9px] text-stone-400 block uppercase font-mono">STILL OWED TO YOU</span>
                        <span className="text-3xl font-extrabold text-white block tracking-tight font-serif">{amountOwed.toFixed(2)} MXCD</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-stone-400 block uppercase font-mono">CONSOLIDATING STATUS</span>
                        <span className="text-xs font-bold text-[#C6F53E]">{collectedOfGroupSplit.toFixed(2)} / {totalCostOfGroupSplit.toFixed(2)} MXCD</span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-emerald-900 rounded-full mt-4 overflow-hidden relative">
                      <div 
                        className="h-full bg-emerald-400 rounded-full"
                        style={{ width: `${(collectedOfGroupSplit / totalCostOfGroupSplit) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions to settle split */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handlePayOurSplit}
                      className="py-2.5 bg-stone-900 text-white font-bold text-xs rounded-xl hover:bg-stone-850 flex items-center justify-center gap-1 shadow"
                    >
                      <Check className="w-4 h-4 text-[#C6F53E]" /> Pay My Share (24.00)
                    </button>
                    <button
                      onClick={() => {
                        setIsSplitRequestOpen(true);
                      }}
                      className="py-2.5 bg-sky-600 text-white font-bold text-xs rounded-xl hover:bg-sky-500 flex items-center justify-center gap-1 shadow"
                    >
                      <Plus className="w-4 h-4" /> Add Expense Item
                    </button>
                  </div>

                  {/* Individual participants payments schedule lists */}
                  <div className="space-y-3 pt-1">
                    <h4 className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Assigned Members Payout Progress</h4>
                    
                    <div className="space-y-2">
                      {splitParticipants.map((p, idx) => (
                        <div key={idx} className="bg-white border border-stone-200 p-2.5 rounded-xl flex justify-between items-center text-xs shadow-sm">
                          <div className="flex items-center space-x-3.5">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-[10px] ${p.avatarBg}`}>
                              {p.initials}
                            </div>
                            <div>
                              <span className="font-bold text-stone-900 block">{p.name}</span>
                              <span className="text-[9px] text-stone-400 block">Equitable Participant</span>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <span className={`font-mono font-bold block ${p.paid >= p.total ? 'text-emerald-600' : 'text-stone-500'}`}>
                              {p.paid.toFixed(2)} / {p.total.toFixed(2)} MXCD
                            </span>
                            <span className={`text-[9.5px] font-semibold uppercase block ${p.paid >= p.total ? 'text-emerald-600' : 'text-amber-600 animate-pulse'}`}>
                              {p.paid >= p.total ? 'Settled' : 'Pending'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* DETAILED ON-CHAIN PAYMENT FLOW DIALOGS (RECEIVE REQUEST, SECURITY AUTH, TRANSACTION DETAILS) */}
        <AnimatePresence>
          {pendingPaymentFlow && pendingPaymentFlow.isOpen && (
            <div className="absolute top-[38px] inset-x-0 bottom-0 bg-[#0d141c] text-[#e9edef] z-50 flex flex-col font-sans select-none overflow-hidden animate-in fade-in duration-200">
              
              {/* SCREEN HEADER */}
              <div className="px-4 py-3 bg-[#202c33] flex justify-between items-center shrink-0 border-b border-[#2d3a43]/20 shadow-[0_1px_3px_rgba(0,0,0,0.2)]">
                <div className="flex items-center space-x-3.5">
                  {pendingPaymentFlow.step !== 'success' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingPaymentFlow.step === 'security') {
                          setPendingPaymentFlow(current => current ? { ...current, step: 'request' } : null);
                        } else {
                          setPendingPaymentFlow(null);
                        }
                      }}
                      className="p-1 text-[#aebac1] hover:text-white rounded-full hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                  ) : (
                    // Placeholder keeping balance layout
                    <div className="w-7 h-7" />
                  )}
                  <h3 className="font-extrabold text-sm.5 text-white tracking-wide">
                    {pendingPaymentFlow.step === 'request' ? '收款请求' : 
                     pendingPaymentFlow.step === 'security' ? '安全验证' : '交易详情'}
                  </h3>
                </div>
                <div className="w-6" /> {/* Spacer */}
              </div>

              {/* SCREEN BODY SCROLLABLE CONTAINER */}
              <div className="flex-1 overflow-y-auto no-scrollbar p-5 pb-28 space-y-5">
                
                {/* STEP 1: PAYMENT REQUEST SCREEN */}
                {pendingPaymentFlow.step === 'request' && (
                  <>
                    {/* Main Request Prompt Block */}
                    <div className="rounded-3xl bg-[#1f2c34]/50 border border-[#2f3c44]/30 px-5 py-6 flex flex-col items-center justify-center text-center relative shadow-sm">
                      <p className="font-extrabold text-[10px] text-stone-400 uppercase tracking-widest leading-none mb-1">
                        对方向您收款
                      </p>
                      
                      <div className="flex items-center space-x-2 mt-3.5">
                        {/* Green coin circle resembling USDT standard */}
                        <div className="w-7.5 h-7.5 rounded-full bg-[#00a884]/20 flex items-center justify-center text-[#00e676] shrink-0">
                          <Coins className="w-4.5 h-4.5" />
                        </div>
                        <span className="text-3.5xl font-black text-white tracking-tight leading-none flex items-center">
                          {parseFloat(pendingPaymentFlow.amount).toFixed(2)}
                          <span className="text-xs font-semibold text-[#8696a0] ml-1.5 uppercase font-sans tracking-wider">MXCD</span>
                        </span>
                      </div>

                      {/* Timer Validity Stamp */}
                      <div className="flex items-center space-x-1.5 mt-4 px-3.5 py-1.5 rounded-full bg-black/25 text-[#aebac1] text-[10.5px] font-medium border border-white/5 shadow-xs">
                        <Clock className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                        <span>请在有效期内支付:</span>
                        <span className="font-mono text-amber-400 font-bold tracking-wide">23:41:41</span>
                      </div>

                      {/* Insufficient balance notifier */}
                      {parseFloat(pendingPaymentFlow.amount) > userBalance && (
                        <div className="mt-4 text-rose-500 font-extrabold text-[11px] leading-tight animate-pulse bg-rose-950/20 px-4 py-2 rounded-xl border border-rose-900/40 w-full">
                          ⚠️ 余额不足，当前数字钱包余额: {userBalance.toFixed(2)} MXCD
                        </div>
                      )}
                    </div>

                    {/* "收款人信息" Information Cards */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] uppercase font-bold text-stone-400 tracking-wider pl-1 select-none">
                        收款人信息
                      </h4>
                      
                      <div className="rounded-2xl bg-[#121b22]/90 border border-[#202c33] p-4.5 space-y-4 shadow-md text-[#e9edef]">
                        {/* Avatar block */}
                        <div className="flex items-center space-x-3">
                          <div className={`w-9.5 h-9.5 rounded-full flex items-center justify-center font-bold text-white text-xs.5 shrink-0 shadow-inner select-none ${pendingPaymentFlow.beneficiary.avatarBg}`}>
                            {pendingPaymentFlow.beneficiary.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-extrabold text-xs.5 text-[#e9edef] block truncate leading-tight">
                              {pendingPaymentFlow.beneficiary.name}
                            </span>
                            <span className="text-[9.5px] text-[#8696a0] block font-mono mt-0.5 tracking-wider uppercase leading-none">
                              MID: {pendingPaymentFlow.beneficiary.mid}
                            </span>
                          </div>
                        </div>

                        {/* Wallet Address section */}
                        <div className="pt-3 border-t border-[#202c33]/70">
                          <span className="text-[9px] text-[#8696a0] font-mono uppercase tracking-wider block">钱包地址</span>
                          <span className="text-[10.5px] text-[#e9edef] font-mono break-all block mt-1.5 bg-black/20 p-2.5 rounded-xl leading-relaxed select-all border border-white/5">
                            0x5f0cf7674760b613e11f45f57e5dac36daeed22
                          </span>
                        </div>

                        {/* Request memo description */}
                        <div className="pt-3 border-t border-[#202c33]/70">
                          <span className="text-[9px] text-[#8696a0] font-mono uppercase tracking-wider block">请求备注</span>
                          <p className="text-[11px] text-stone-300 font-sans leading-relaxed mt-1.5 italic">
                            "{pendingPaymentFlow.memo}"
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* "网络费用" Fees Section */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] uppercase font-bold text-stone-400 tracking-wider pl-1 select-none">
                        网络费用
                      </h4>
                      
                      <div className="rounded-2xl bg-[#121b22]/90 border border-[#202c33] p-4 flex justify-between items-center shadow-md select-none">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#182229] flex items-center justify-center shrink-0">
                            <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-white block truncate">快速 | 0.01 MXCD</span>
                            <span className="text-[9.5px] text-[#8696a0] block mt-0.5 leading-none font-medium">($0.01 USD equivalente)</span>
                          </div>
                        </div>
                        
                        <div className="relative w-8.5 h-8.5 flex items-center justify-center font-mono text-[10px] text-emerald-400 shrink-0 select-none">
                          <svg className="absolute inset-0 w-full h-full -rotate-90">
                            <circle cx="17" cy="17" r="14" fill="none" stroke="#202c33" strokeWidth="2.5" />
                            <circle cx="17" cy="17" r="14" fill="none" stroke="#10b981" strokeWidth="2.5" strokeDasharray="88" strokeDashoffset="15" />
                          </svg>
                          <span className="font-bold relative leading-none mt-0.5">30s</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* STEP 2: SECURITY VERIFICATION SCREEN */}
                {pendingPaymentFlow.step === 'security' && (
                  <>
                    <div className="text-center pb-1 pt-1.5 select-none">
                      <span className="text-xs font-bold text-[#8696a0] tracking-wider uppercase block">请通过以下验证完成授权支付</span>
                      <span className="text-[9.5px] text-stone-500 block mt-1 font-semibold">需要 1 个强验证方式以签署链上合约</span>
                    </div>
                    
                    {/* List Items */}
                    <div className="space-y-3.5">
                      <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider pl-1 flex items-center gap-1.5 select-none">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#00e676]" />
                        必要验证
                      </span>

                      {/* 钱包密码 Item */}
                      <div 
                        onClick={() => setShowPasscodeInput(true)}
                        className="w-full flex justify-between items-center bg-[#121b22] hover:bg-[#1e2a30] border border-[#202c33] p-4 rounded-2xl cursor-pointer active:scale-[0.98] transition-all group shadow-sm"
                      >
                        <div className="flex items-center space-x-3.5 min-w-0">
                          <div className="w-8.5 h-8.5 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform shrink-0">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs.5 font-extrabold text-white block">钱包密码</span>
                            <span className="text-[9.5px] text-[#8696a0] block mt-0.5 truncate">验证去中心化保管库锁屏数字密钥</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#8696a0]" />
                      </div>

                      <div className="pt-4 select-none">
                        <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider pl-1 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-stone-600" />
                          选择验证 (0/1)
                        </span>
                      </div>

                      {/* Multi optional list items (disabled for testing focus on wallet passcode) */}
                      <div className="space-y-2.5 opacity-45 select-none">
                        {/* Google Authenticator */}
                        <div className="w-full flex justify-between items-center bg-[#121b22]/70 border border-[#202c33]/70 p-3.5 rounded-xl pointer-events-none">
                          <div className="flex items-center space-x-3.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-stone-200 block">身份验证器APP</span>
                              <span className="text-[9px] text-[#8696a0] block mt-0.5">Google / Meridian 令牌生成器</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-600" />
                        </div>

                        {/* Email OTP */}
                        <div className="w-full flex justify-between items-center bg-[#121b22]/70 border border-[#202c33]/70 p-3.5 rounded-xl pointer-events-none">
                          <div className="flex items-center space-x-3.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-400 shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-stone-200 block">邮箱</span>
                              <span className="text-[9px] text-[#8696a0] block mt-0.5">向关联安全邮箱发送一次性信札凭证</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-600" />
                        </div>

                        {/* SMS code */}
                        <div className="w-full flex justify-between items-center bg-[#121b22]/70 border border-[#202c33]/70 p-3.5 rounded-xl pointer-events-none">
                          <div className="flex items-center space-x-3.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 shrink-0">
                              <Phone className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-stone-200 block">手机号码</span>
                              <span className="text-[9px] text-[#8696a0] block mt-0.5">向本地安全绑定卡发送数字认证短信</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-600" />
                        </div>
                      </div>
                    </div>
                    
                    {/* Links */}
                    <div className="flex flex-col items-center space-y-2 pt-8 text-center select-none shrink-0 border-t border-[#202c33]/35">
                      <button type="button" className="text-[#00a884] hover:text-[#00c99e] font-bold text-xs hover:underline cursor-pointer transition-colors">
                        使用通行密钥 (Passkey) 验证
                      </button>
                      <button type="button" className="text-stone-500 hover:text-stone-400 font-semibold text-[10.5px] hover:underline cursor-pointer transition-colors">
                        验证方式不可用？
                      </button>
                    </div>
                  </>
                )}

                {/* STEP 3: TRANSACTION DETAILS SCREEN */}
                {pendingPaymentFlow.step === 'success' && (
                  <>
                    {/* Big Checked Success Prompt Callout */}
                    <div className="rounded-3xl bg-[#1f2c34]/50 border border-emerald-500/20 px-5 py-6 flex flex-col items-center justify-center text-center relative shadow-sm">
                      {/* Circle success green badge */}
                      <div className="w-13 h-13 rounded-full bg-emerald-500 flex items-center justify-center text-[#111b21] shadow-[0_4px_15px_rgba(16,185,129,0.3)] select-none">
                        <Check className="w-7 h-7 stroke-[3px]" />
                      </div>
                      
                      <h4 className="font-extrabold text-sm.5 text-[#00e676] tracking-wide mt-3.5 leading-none">
                        支付成功
                      </h4>
                      
                      {/* Amount */}
                      <div className="text-3.5xl font-black text-white mt-3.5 tracking-tight leading-none flex items-center justify-center gap-1.5">
                        <Coins className="w-7 h-7 text-emerald-400 shrink-0" />
                        <span>{parseFloat(pendingPaymentFlow.amount).toFixed(2)}</span>
                        <span className="text-xs font-bold text-[#8696a0] uppercase">MXCD</span>
                      </div>
                    </div>

                    {/* Receipt Receiver Static Info card */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] uppercase font-bold text-stone-400 tracking-wider pl-1 select-none">
                        收款人信息
                      </h4>
                      
                      <div className="rounded-2xl bg-[#121b22]/90 border border-[#202c33] p-4.5 shadow-md">
                        <div className="flex items-center space-x-3 select-none">
                          <div className={`w-9.5 h-9.5 rounded-full flex items-center justify-center font-bold text-white text-xs.5 shrink-0 ${pendingPaymentFlow.beneficiary.avatarBg}`}>
                            {pendingPaymentFlow.beneficiary.initials}
                          </div>
                          <div>
                            <span className="font-extrabold text-xs.5 text-[#e9edef] block leading-tight">
                              {pendingPaymentFlow.beneficiary.name}
                            </span>
                            <span className="text-[9.5px] text-[#8696a0] block font-mono mt-0.5 tracking-wider uppercase leading-none">
                              MID: {pendingPaymentFlow.beneficiary.mid}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* On-Chain Info ledger list */}
                    <div className="rounded-2xl bg-[#121b22]/90 border border-[#202c33] p-4.5 space-y-3.5 shadow-md text-xs.5">
                      {/* Row 1 */}
                      <div className="flex justify-between items-center py-1 border-b border-[#202c33]/45 select-all">
                        <span className="text-[#8696a0] font-sans">交易网络</span>
                        <span className="font-extrabold text-white flex items-center gap-1.5 select-none text-[12px]">
                          <Activity className="w-3.5 h-3.5 text-rose-500 animate-pulse shrink-0" />
                          {pendingPaymentFlow.network}
                        </span>
                      </div>

                      {/* Row 2 */}
                      <div className="flex justify-between items-center py-1 border-b border-[#202c33]/45">
                        <span className="text-[#8696a0]">时间</span>
                        <span className="font-mono text-stone-300 font-bold select-all">
                          {new Date().toISOString().replace('T', ' ').substr(0, 19)} (UTC)
                        </span>
                      </div>

                      {/* Row 3 */}
                      <div className="flex justify-between items-center py-1 border-b border-[#202c33]/45 select-none">
                        <span className="text-[#8696a0]">Gas Fee</span>
                        <span className="font-mono text-emerald-400 font-black">
                          {pendingPaymentFlow.gasFee}
                        </span>
                      </div>

                      {/* Row 4 */}
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#8696a0] select-none">交易HASH</span>
                        <div className="font-mono text-stone-300 text-[10px] tracking-tight leading-none flex items-center gap-1.5">
                          <span className="select-all">
                            {pendingPaymentFlow.txHash.substring(0, 8)}...{pendingPaymentFlow.txHash.substr(-8)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(pendingPaymentFlow.txHash);
                              alert('交易 HASH 已成功复制到剪贴板！');
                            }}
                            className="text-[#00a884] hover:text-[#00c99e] font-sans font-extrabold text-[10px] uppercase underline cursor-pointer select-none pl-1 transition-colors outline-none"
                          >
                            [复制]
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}

              </div>

              {/* STICKY SCREEN FOOTER ACTION */}
              <div className="absolute bottom-0 inset-x-0 p-5 bg-[#0d141c]/95 border-t border-[#2d3a43]/20 backdrop-blur-md flex items-center gap-4.5 z-45 shrink-0">
                {pendingPaymentFlow.step === 'request' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPendingPaymentFlow(null)}
                      className="flex-1 py-3.5 border border-[#3e4a52] hover:bg-white/5 active:scale-95 transition-all text-stone-300 hover:text-white text-xs font-black rounded-xl text-center select-none cursor-pointer outline-none shrink-0"
                    >
                      拒绝
                    </button>
                    <button
                      type="button"
                      disabled={parseFloat(pendingPaymentFlow.amount) > userBalance}
                      onClick={() => setPendingPaymentFlow(current => current ? { ...current, step: 'security' } : null)}
                      className={`flex-1 py-3.5 text-xs font-black rounded-xl text-center select-none shadow-md transition-all outline-none shrink-0 border border-transparent ${
                        parseFloat(pendingPaymentFlow.amount) > userBalance
                          ? 'bg-[#202c33] text-[#8696a0] opacity-50 cursor-not-allowed'
                          : 'bg-[#10b981] hover:bg-[#059669] text-white active:scale-95 cursor-pointer'
                      }`}
                    >
                      立即支付
                    </button>
                  </>
                )}

                {pendingPaymentFlow.step === 'security' && (
                  <button
                    type="button"
                    onClick={() => setShowPasscodeInput(true)}
                    className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl active:scale-95 transition-all outline-none text-center select-none cursor-pointer border border-transparent shrink-0"
                  >
                    使用钱包密码授权支付
                  </button>
                )}

                {pendingPaymentFlow.step === 'success' && (
                  <button
                    type="button"
                    onClick={() => {
                      handleExecuteActualPaymentOnChain();
                      setPendingPaymentFlow(null);
                    }}
                    className="w-full py-3.5 bg-[#10b981] hover:bg-[#059669] text-white font-black text-xs rounded-xl active:scale-95 transition-all outline-none text-center select-none cursor-pointer border border-transparent shrink-0"
                  >
                    确定
                  </button>
                )}
              </div>

              {/* PASSCODE ENTRY SLIDES-UP SHEET OVERLAY */}
              <AnimatePresence>
                {showPasscodeInput && (
                  <div className="absolute inset-0 bg-black/65 z-60 flex items-end justify-center">
                    <div className="absolute inset-0 z-10" onClick={() => setShowPasscodeInput(false)} />
                    
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: 'spring', damping: 25 }}
                      className="w-full bg-[#1e2a30] rounded-t-[28px] border-t border-[#2d3a43] p-6 pb-8 z-20 shadow-2xl relative select-none"
                    >
                      <h3 className="font-black text-center text-sm.5 text-[#e9edef] tracking-wide mb-1 leading-normal select-none">
                        请输入您的数字安全钱包交易密码
                      </h3>
                      <p className="text-[10px] text-stone-400 text-center mb-6 font-medium select-none">默认内置测试密码：123456</p>
                      
                      <div className="flex flex-col items-center space-y-4">
                        <input
                          type="password"
                          placeholder="******"
                          maxLength={6}
                          value={paymentPasscode}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9]/g, '');
                            setPaymentPasscode(val);
                            if (val.length === 6) {
                              setIsVerifyingPasscode(true);
                              setTimeout(() => {
                                setIsVerifyingPasscode(false);
                                setShowPasscodeInput(false);
                                setPaymentPasscode('');
                                setPendingPaymentFlow(current => current ? { ...current, step: 'success' } : null);
                              }, 1300);
                            }
                          }}
                          className="w-44 text-center py-4 bg-black/40 text-[#00e676] rounded-xl text-2xl font-mono border-2 border-[#10b981]/55 font-bold focus:border-[#10b981] focus:outline-none tracking-widest placeholder:opacity-20 animate-pulse"
                          autoFocus
                        />
                        
                        {isVerifyingPasscode ? (
                          <div className="flex items-center space-x-2 text-[#00e676] text-xs font-semibold animate-pulse select-none">
                            <span className="w-3.5 h-3.5 border-2 border-t-transparent border-[#00e676] rounded-full animate-spin shrink-0" />
                            <span>安全要素特征验证密码上链中...</span>
                          </div>
                        ) : (
                          <p className="text-[10px] text-[#00a884] text-center font-bold tracking-wide select-none">
                            满 6 位将自动执行智能合约数字证书代扣签发
                          </p>
                        )}
                        
                        <button
                          type="button"
                          onClick={() => setShowPasscodeInput(false)}
                          className="mt-2 text-stone-400 hover:text-white font-extrabold text-xs py-2 px-8 bg-[#2d3a43] hover:bg-[#394954] rounded-lg transition-colors cursor-pointer outline-none select-none"
                        >
                          取消
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

            </div>
          )}
        </AnimatePresence>

        {/* MODAL 2: SEND / TRANSFER MXCD COOPERATIVE FUNDS */}
        <AnimatePresence>
          {isPayModalOpen && (
            <div className="absolute top-[38px] inset-x-0 bottom-0 bg-black/75 backdrop-blur-sm z-50 flex items-end justify-center">
              <motion.div
                initial={{ y: 200, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 200, opacity: 0 }}
                className="w-full bg-[#141A18] text-stone-100 rounded-t-[32px] p-5 pb-8 border-t border-stone-800"
              >
                <div className="flex justify-between items-center pb-3 mb-4 border-b border-stone-850">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#C6F53E]">Transfer Resident Funds (MXCD)</h3>
                  <button onClick={() => setIsPayModalOpen(false)} className="px-3 py-1 bg-stone-900 hover:bg-stone-850 rounded-full text-xs font-bold font-mono">Cancel</button>
                </div>

                <form onSubmit={handleMakePayment} className="space-y-4 text-xs">
                  
                  {/* Select recipient */}
                  <div className="space-y-2">
                    <label className="text-[9.5px] uppercase tracking-wider text-stone-400 font-mono block">SELECT CONTACT FOR PAYMENT</label>
                    <select
                      value={payTarget}
                      onChange={(e) => setPayTarget(e.target.value)}
                      className="w-full bg-stone-950 p-3 rounded-xl border border-stone-850 text-white font-medium focus:border-[#C6F53E] focus:outline-none"
                    >
                      <option value="emma">Emma Smith (Lunch and household transfer)</option>
                      <option value="michael">Michael Lee (Shared taxi contribution)</option>
                      <option value="helpdesk">Robert Harris (Solar Grid Contractor)</option>
                    </select>
                  </div>

                  {/* Amount */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-[9.5px] uppercase tracking-wider text-stone-400 font-mono">TRANSFER VALUE (MXCD)</label>
                      <span className="text-[10px] text-stone-500">Balance: {userBalance.toFixed(2)} MXCD</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="20.00"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full bg-stone-950 pl-4 pr-16 py-3.5 rounded-xl border border-stone-850 text-white font-extrabold text-lg focus:border-[#C6F53E] focus:outline-none font-mono"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-[#C6F53E] text-xs font-mono">MXCD</span>
                    </div>
                  </div>

                  {/* Memo */}
                  <div className="space-y-2">
                    <label className="text-[9.5px] uppercase tracking-wider text-stone-400 font-mono block">MEMO / REFERENCE NOTES</label>
                    <input
                      type="text"
                      placeholder="e.g. Refund for St. Peter's bread basket"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      className="w-full bg-stone-950 px-4 py-3 rounded-xl border border-stone-850 text-white focus:border-[#C6F53E] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 bg-[#C6F53E] hover:bg-[#b5e227] text-stone-950 rounded-xl font-bold cursor-pointer font-sans transition-all active:scale-98 shadow shadow-[#C6F53E]/20"
                  >
                    Authorize Cryptographic Payout Key
                  </button>

                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* MODAL 3: REQUEST SPLIT / ADD EXPENSE ITEM */}
        <AnimatePresence>
          {isSplitRequestOpen && (
            <div className="absolute top-[38px] inset-x-0 bottom-0 bg-black/75 backdrop-blur-sm z-50 flex items-end justify-center">
              <motion.div
                initial={{ y: 200, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 200, opacity: 0 }}
                className="w-full bg-[#141A18] text-stone-100 rounded-t-[32px] p-5 pb-8 border-t border-stone-800"
              >
                <div className="flex justify-between items-center pb-3 mb-4 border-b border-stone-850">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-sky-400">Add Group Splitting Cost</h3>
                  <button onClick={() => setIsSplitRequestOpen(false)} className="px-3 py-1 bg-stone-900 hover:bg-stone-850 rounded-full text-xs font-bold font-mono">Cancel</button>
                </div>

                <form onSubmit={handleAddNewSplitItem} className="space-y-4 text-xs">
                  
                  <div className="space-y-2">
                    <label className="text-[9.5px] uppercase tracking-wider text-stone-400 font-mono block">EXPENSE DESCRIPTION</label>
                    <input
                      type="text"
                      placeholder="e.g. Biodegradable Trash Bags & Snorkel Rakes"
                      required
                      value={splitEventName}
                      onChange={(e) => setSplitEventName(e.target.value)}
                      className="w-full bg-stone-950 px-4 py-3 rounded-xl border border-stone-850 text-white focus:border-[#C6F53E] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9.5px] uppercase tracking-wider text-stone-400 font-mono block">TOTAL COST OF PURCHASE (MXCD)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="144.00"
                        required
                        value={splitEventCost}
                        onChange={(e) => setSplitEventCost(e.target.value)}
                        className="w-full bg-stone-950 pl-4 pr-16 py-3.5 rounded-xl border border-stone-850 text-white font-extrabold text-lg focus:border-[#C6F53E] focus:outline-none font-mono"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-[#C6F53E] text-xs font-mono">MXCD</span>
                    </div>
                    <span className="text-[9px] text-stone-500 block">This cost will be distributed equally among all 6 active residents.</span>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold cursor-pointer transition-all active:scale-98"
                  >
                    Distribute Split to Salem Members
                  </button>

                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* VIRTUAL QR CAMERA SCANNER SIMULATION FRAME */}
        {isScannerOpen && (
          <div className="absolute top-[38px] inset-x-0 bottom-0 bg-[#040D0B] z-50 flex flex-col justify-center items-center p-4">
            <div className="w-60 h-60 border-4 border-[#C1FC35] rounded-3xl relative flex flex-col justify-center items-center overflow-hidden animate-pulse">
              <span className="absolute top-0 left-0 right-0 h-1 bg-[#C1FC35]/80 animate-bounce" />
              <div className="w-10 h-10 border-t-4 border-l-4 border-[#C1FC35] absolute top-2 left-2" />
              <div className="w-10 h-10 border-t-4 border-r-4 border-[#C1FC35] absolute top-2 right-2" />
              <div className="w-10 h-10 border-b-4 border-l-4 border-[#C1FC35] absolute bottom-2 left-2" />
              <div className="w-10 h-10 border-b-4 border-r-4 border-[#C1FC35] absolute bottom-2 right-2" />
              <QrCode className="w-20 h-20 text-stone-800" />
            </div>
            
            <p className="text-white font-medium text-xs mt-6 text-center">{scannerFeedback}</p>
            <p className="text-[#a1b8b2] text-[10px] mt-2 text-center max-w-xs">{`Please hold code in front of the lens. Uses Montserrat resident credential keys.`}</p>
            
            <button 
              onClick={() => setIsScannerOpen(false)}
              className="mt-8 px-5 py-2.5 bg-stone-900 border border-stone-800 rounded-xl text-stone-300 font-bold text-xs hover:text-white"
            >
              Close Scanner Lens
            </button>
          </div>
        )}

        {/* ADD CONTACT OVERLAY (添加联系人 - CHANGED TO DECENTRALIZED MID SEARCH) */}
        <AnimatePresence>
          {isAddContactOpen && (
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 220 }}
              className="absolute top-[38px] inset-x-0 bottom-0 bg-[#0b141a] text-white z-50 flex flex-col font-sans"
            >
              {/* Header */}
              <div className="h-14 bg-[#121b22] px-4 flex justify-between items-center border-b border-[#222d34] flex-none">
                <div className="flex items-center space-x-4">
                  <button 
                    onClick={() => {
                      setIsAddContactOpen(false);
                      setMidSearchQuery('');
                      setSelectedSearchProfile(null);
                    }}
                    className="p-1 hover:bg-[#202c33] rounded-full text-stone-300 transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5 text-white" />
                  </button>
                  <span className="font-bold text-base text-[#e9edef]">查找 MID 账户</span>
                </div>
                {/* QR Code Action to toggle scanner tab */}
                <button 
                  type="button"
                  onClick={() => {
                    setActiveQrTab('scan-qr');
                    setIsQrCodeScreenOpen(true);
                  }}
                  className="p-2 hover:bg-[#202c33] rounded-full text-stone-300 transition-colors flex items-center gap-1.5 bg-[#1f2c34] px-3.5 py-1.5 rounded-full"
                  title="二维码扫码"
                >
                  <QrCode className="w-4 h-4 text-[#00a884]" />
                  <span className="text-[10px] text-[#00e676] font-extrabold">扫码添加</span>
                </button>
              </div>

              {/* Form & Search Body */}
              <div className="flex-1 p-5 flex flex-col justify-between overflow-y-auto no-scrollbar bg-[#0b141a]">
                
                <div className="space-y-4">
                  {/* Two tabs above the input box */}
                  <div className="flex bg-[#1f2c34] p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTab('mid');
                        setIsAreaCodeDropdownOpen(false);
                      }}
                      className={`flex-1 py-2.5 text-center text-xs font-bold rounded-lg transition-all ${
                        searchTab === 'mid' 
                          ? 'bg-[#00a884] text-[#0b141a] shadow-md' 
                          : 'text-[#8696a0] hover:text-white'
                      }`}
                    >
                      MID
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTab('phone-email');
                        setIsAreaCodeDropdownOpen(false);
                      }}
                      className={`flex-1 py-2.5 text-center text-xs font-bold rounded-lg transition-all ${
                        searchTab === 'phone-email' 
                          ? 'bg-[#00a884] text-[#0b141a] shadow-md' 
                          : 'text-[#8696a0] hover:text-white'
                      }`}
                    >
                      手机 / 邮箱
                    </button>
                  </div>

                  {/* Input field depending on active tab */}
                  {searchTab === 'mid' ? (
                    <div className="relative w-full flex items-center mb-1">
                      <span className="absolute left-4 text-[#8696a0]">
                        <Search className="w-4 h-4" />
                      </span>
                      <input
                        type="text"
                        placeholder="请输入 MID 编号（如: 6E1A8B4D）"
                        value={searchMid}
                        onChange={(e) => setSearchMid(e.target.value)}
                        className="w-full bg-[#1f2c34] text-white text-xs pl-11 pr-10 py-3.5 rounded-2xl border border-[#2d3a42] focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] focus:outline-none transition-all placeholder:text-[11px] placeholder:text-[#8696a0]/70"
                      />
                      {searchMid && (
                        <button 
                          type="button"
                          onClick={() => setSearchMid('')}
                          className="absolute right-4 p-1 rounded-full text-[#8696a0] hover:text-white transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Detect phone and show Area Code Selector */}
                      {(() => {
                        const trimmed = searchPhoneEmail.trim();
                        const isPhone = trimmed.length > 0 && /^\d+$/.test(trimmed.replace(/[\s-+]/g, ''));
                        
                        return (
                          <div className="flex gap-2">
                            {isPhone && (
                              <div className="relative shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setIsAreaCodeDropdownOpen(!isAreaCodeDropdownOpen)}
                                  className="h-full bg-[#1f2c34] text-white border border-[#2d3a42] px-3.5 rounded-2xl flex items-center gap-1 hover:bg-[#26353e] text-xs font-bold transition-all"
                                >
                                  <span>{phoneAreaCode}</span>
                                  <ChevronDown className="w-3.5 h-3.5 text-[#8696a0]" />
                                </button>
                                
                                {isAreaCodeDropdownOpen && (
                                  <div className="absolute top-full mt-1.5 left-0 w-32 bg-[#1f2c34] border border-[#2d3a42] rounded-xl shadow-2xl z-40 overflow-hidden text-left py-1">
                                    {[
                                      { code: '+86', label: '中国 (+86)' },
                                      { code: '+1', label: '美国 (+1)' },
                                      { code: '+852', label: '中国香港 (+852)' },
                                      { code: '+44', label: '英国 (+44)' }
                                    ].map((opt) => (
                                      <button
                                        key={opt.code}
                                        type="button"
                                        onClick={() => {
                                          setPhoneAreaCode(opt.code);
                                          setIsAreaCodeDropdownOpen(false);
                                        }}
                                        className={`w-full px-3 py-2.5 text-left text-[11px] hover:bg-[#2c3d47] transition-colors ${
                                          phoneAreaCode === opt.code ? 'text-[#00e676] bg-[#2c3d47]/50 font-bold' : 'text-stone-300'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="relative flex-1">
                              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8696a0]">
                                <Search className="w-4 h-4" />
                              </span>
                              <input
                                type="text"
                                placeholder="请输入绑定的手机号或邮箱"
                                value={searchPhoneEmail}
                                onChange={(e) => setSearchPhoneEmail(e.target.value)}
                                className="w-full bg-[#1f2c34] text-white text-xs pl-11 pr-10 py-3.5 rounded-2xl border border-[#2d3a42] focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] focus:outline-none transition-all placeholder:text-[11px] placeholder:text-[#8696a0]/70"
                              />
                              {searchPhoneEmail && (
                                <button 
                                  type="button"
                                  onClick={() => setSearchPhoneEmail('')}
                                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#8696a0] hover:text-white transition-all"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Info block */}
                  <p className="text-[10px] text-[#8696a0]/85 px-1 leading-relaxed">
                    💡 请输入对方已绑定的 MID 编号、手机号码或电子邮箱来精确查找对方。
                  </p>

                  {/* Demo Account recommendations for test */}
                  <div className="bg-[#1f2c34]/50 border border-[#2d3a42]/30 p-3.5 rounded-xl text-left select-none animate-in fade-in duration-200">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#00a884] mb-2">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#00e676]" />
                      <span>测试提示：系统已为您匹配以下测试账号：</span>
                    </div>
                    <div className="space-y-2">
                      {searchTab === 'mid' ? (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-[10px] text-[#8696a0]">
                            请选择以下预设的 MID 编号（点击自动填入）：
                          </p>
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {[
                              { label: '丁建国 (6E1A8B4D)', value: '6E1A8B4D' },
                              { label: 'Emma (4F9C2E1A)', value: '4F9C2E1A' },
                              { label: 'Michael (9A3B4C5D)', value: '9A3B4C5D' }
                            ].map((item) => (
                              <button
                                key={item.value}
                                type="button"
                                onClick={() => setSearchMid(item.value)}
                                className="text-[10px] px-2.5 py-1.5 bg-[#121b22] hover:bg-[#1f2d37] border border-[#2b3a44] text-[#e9edef] rounded-lg transition-colors cursor-pointer"
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-[10px] text-[#8696a0]">
                            可选手机号码或邮箱（点击可自动填入并校准区号）：
                          </p>
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {[
                              { label: '手机: 13426338885 (+86)', code: '+86', value: '13426338885' },
                              { label: '手机: 555-0199 (+1)', code: '+1', value: '5550199' },
                              { label: '邮箱: jack.ding@meridian.org', isEmail: true, value: 'jack.ding@meridian.org' },
                              { label: '邮箱: emma.wood@meridian.org', isEmail: true, value: 'emma.wood@meridian.org' }
                            ].map((item, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setSearchPhoneEmail(item.value);
                                  if (!item.isEmail && item.code) {
                                    setPhoneAreaCode(item.code);
                                  }
                                }}
                                className="text-[10px] px-2.5 py-1.5 bg-[#121b22] hover:bg-[#1f2d37] border border-[#2b3a44] text-[#e9edef] rounded-lg transition-colors cursor-pointer"
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Area with "下一步" (Next Step Button) */}
                <div className="pt-8 pb-4 flex-none">
                  <button
                    type="button"
                    onClick={handleNextStepSearch}
                    disabled={searchTab === 'mid' ? !searchMid.trim() : !searchPhoneEmail.trim()}
                    className={`w-full py-4 font-extrabold text-sm tracking-widest rounded-xl transition-all cursor-pointer text-center select-none shadow-md ${
                      (searchTab === 'mid' ? searchMid.trim() : searchPhoneEmail.trim())
                        ? 'bg-[#00a884] hover:bg-[#00c99e] text-[#0b141a] active:scale-98'
                        : 'bg-[#1f2c34] text-stone-600 cursor-not-allowed border border-[#2a373f]'
                    }`}
                  >
                    下一步
                  </button>
                </div>

              </div>

              {/* Dedicated Profile Screen Layer */}
              <AnimatePresence>
                {selectedSearchProfile && (
                  <motion.div
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '100%' }}
                    transition={{ type: 'spring', damping: 26, stiffness: 220 }}
                    className="absolute inset-0 bg-[#0b141a] z-55 flex flex-col font-sans"
                  >
                    {/* Profile Header */}
                    <div className="h-14 bg-[#121b22] px-4 flex items-center space-x-4 border-b border-[#222d34] flex-none">
                      <button 
                        onClick={() => setSelectedSearchProfile(null)}
                        className="p-1 hover:bg-[#202c33] rounded-full text-stone-300 transition-colors"
                      >
                        <ArrowLeft className="w-5 h-5 text-white" />
                      </button>
                      <span className="font-bold text-base text-[#e9edef]">详细资料</span>
                    </div>

                    {/* Profile Body */}
                    <div className="flex-1 overflow-y-auto no-scrollbar bg-[#0b141a] flex flex-col">
                      {/* Top background color slot with avatar partly overlapping */}
                      <div className="h-28 bg-gradient-to-r from-[#121b22] to-[#123C30] relative w-full flex-none">
                        <div className="absolute top-2.5 right-4 text-[9px] font-mono text-[#00a884]/60 font-bold tracking-widest uppercase">
                          Meridian DID
                        </div>
                      </div>

                      {/* Avatar & Main Username */}
                      <div className="px-5 -mt-12 relative z-10 flex flex-col items-center">
                        <div className={`w-24 h-24 rounded-full ${selectedSearchProfile.avatarBg} border-4 border-[#0b141a] flex items-center justify-center font-extrabold text-white text-3xl shadow-xl`}>
                          {selectedSearchProfile.initials}
                        </div>

                        <h2 className="text-white font-extrabold text-lg mt-3.5 tracking-tight flex items-center gap-1.5 justify-center">
                          {selectedSearchProfile.name}
                          <span className="inline-flex text-[9px] bg-emerald-950 text-[#00e676] px-1.5 py-0.5 rounded border border-emerald-500/20 font-bold uppercase select-none scale-90">
                            已认证
                          </span>
                        </h2>
                        <p className="text-[10px] text-stone-400 font-mono mt-1 font-bold tracking-wider">{selectedSearchProfile.midId}</p>
                      </div>

                      {/* Detailed information fields list styled like our visual standard */}
                      <div className="p-5 mt-4 space-y-4 flex-1">
                        <div className="bg-[#121b22]/75 border border-[#222d34]/50 rounded-2xl p-4.5 space-y-3.5">
                          <div className="border-b border-[#222d34]/40 pb-3 flex justify-between items-center text-xs">
                            <span className="text-stone-400 font-medium">真实姓名</span>
                            <span className="text-white font-bold">{selectedSearchProfile.name}</span>
                          </div>

                          <div className="border-b border-[#222d34]/40 pb-3 flex justify-between items-center text-xs">
                            <span className="text-stone-400 font-medium">MID</span>
                            <span className="text-[#00e676] font-mono font-bold">{selectedSearchProfile.midId}</span>
                          </div>

                          {selectedSearchProfile.phone && (
                            <div className="border-b border-[#222d34]/40 pb-3 flex justify-between items-center text-xs">
                              <span className="text-stone-400 font-medium">手机号码</span>
                              <span className="text-white font-medium">{maskPhone(selectedSearchProfile.phone)}</span>
                            </div>
                          )}

                          {selectedSearchProfile.email && (
                            <div className="border-b border-[#222d34]/40 pb-3 flex justify-between items-center text-xs">
                              <span className="text-stone-400 font-medium">绑定邮箱</span>
                              <span className="text-white font-medium">{maskEmail(selectedSearchProfile.email)}</span>
                            </div>
                          )}

                          <div className="pt-0.5 flex justify-between items-center text-xs">
                            <span className="text-stone-400 font-medium">去中心化共识</span>
                            <span className="text-stone-300 font-normal">已通过 Meridian 安全验证</span>
                          </div>
                        </div>

                        {/* Security notice or system status info */}
                        <div className="p-3.5 bg-[#121b22]/40 rounded-xl flex items-start space-x-2.5 border border-[#222d34]/20">
                          <span className="text-[#00a884] text-xs">🔒</span>
                          <p className="text-[10px] text-stone-500 leading-normal">
                            提示：该账户已在 Meridian 公链多维去中心化身份(DID)网络中完成节点密钥配对，所有信息经由端到端加密保护。
                          </p>
                        </div>
                      </div>

                      {/* Bottom Action Area */}
                      <div className="p-5 bg-[#121b22]/30 border-t border-[#222d34]/40 flex-none">
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              handleDirectChatFromSearch(selectedSearchProfile);
                              setSelectedSearchProfile(null);
                            }}
                            className="flex-1 py-3.5 bg-[#202c33] hover:bg-[#2c3d47] text-white font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer text-center select-none shadow-md flex items-center justify-center gap-1.5"
                          >
                            <MessageSquare className="w-4 h-4 text-[#00a884]" />
                            发起聊天
                          </button>

                          {contacts.some(c => c.id === selectedSearchProfile.id) ? (
                            <button
                              type="button"
                              disabled
                              className="flex-1 py-3.5 bg-[#202c33]/80 border border-[#2d3a42]/30 text-[#8696a0] font-extrabold text-xs tracking-wider rounded-xl cursor-default text-center select-none flex items-center justify-center gap-1.5"
                            >
                              <CheckCheck className="w-4 h-4 text-[#00a884]" />
                              已是好友
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setWeChatAddFlow({
                                  isOpen: true,
                                  contactId: selectedSearchProfile.id,
                                  contactName: selectedSearchProfile.name,
                                  remark: selectedSearchProfile.name,
                                  verificationMsg: `我是${userName}`,
                                  tags: [],
                                  selectedPermission: 'all',
                                  source: 'profile',
                                  rawProfile: selectedSearchProfile
                                });
                              }}
                              className="flex-1 py-3.5 bg-[#00a884] hover:bg-[#00c99e] text-[#0b141a] font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer text-center select-none shadow-md flex items-center justify-center gap-1.5"
                            >
                              <UserPlus className="w-4 h-4" />
                              添加到联系人
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </motion.div>
          )}
        </AnimatePresence>

        {/* Account Not Found Alert Modal (Alipay Style Alert as shown in Fig 2) */}
        <AnimatePresence>
          {isAccountNotFoundDialogOpen && (
            <div className="absolute inset-0 bg-[#000000]/70 z-100 flex items-center justify-center p-6 select-none animate-in fade-in duration-200">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                className="w-[280px] bg-white text-[#2a2a2a] rounded-[24px] overflow-hidden flex flex-col shadow-2xl"
              >
                {/* Content */}
                <div className="p-6 text-center">
                  <p className="text-[#333333] text-[13.5px] leading-6 font-medium mt-3 px-1">
                    {notFoundDialogMsg || '你搜索的账号不存在，请更换手机号或邮箱后重新搜索'}
                  </p>
                </div>

                {/* Blue pill confirm button */}
                <div className="px-5 pb-5 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAccountNotFoundDialogOpen(false)}
                    className="w-full py-3.5 bg-[#0084ff] hover:bg-[#1375ec] active:bg-[#0b63cc] text-white font-bold text-sm tracking-wide rounded-full text-center transition-all select-none shadow-md active:scale-97"
                  >
                    确定
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* WECHAT STYLE FRIEND VERIFICATION AND REMARKS MODAL */}
        <AnimatePresence>
          {weChatAddFlow && weChatAddFlow.isOpen && (
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 220 }}
              className="absolute top-[38px] inset-x-0 bottom-0 bg-[#111c24] text-white z-[75] flex flex-col font-sans select-none overflow-hidden"
            >
              {/* WeChat Header */}
              <div className="h-14 bg-[#19232d] px-4.5 flex items-center justify-between border-b border-[#202c33]/55 flex-none shadow-sm relative z-10">
                <button
                  type="button"
                  onClick={() => setWeChatAddFlow(null)}
                  className="text-stone-300 hover:text-white font-medium text-sm transition-colors cursor-pointer py-1 px-2 -ml-2 hover:bg-[#2c373f]/20 rounded-md"
                >
                  取消
                </button>
                
                <h3 className="text-white font-bold text-sm text-center">添加到联系人</h3>
                
                <button
                  type="button"
                  onClick={() => handleConfirmWeChatAdd(
                    weChatAddFlow.contactId,
                    weChatRemark,
                    '',
                    'all',
                    weChatAddFlow.rawProfile
                  )}
                  className="bg-[#00a884] hover:bg-[#00c99e] text-[#0b141a] font-extrabold text-[12px] px-4.5 py-1.5 rounded-[6px] transition-all hover:scale-[1.02] shadow-sm cursor-pointer"
                >
                  确定
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-4.5 py-6 space-y-6 scrollbar-none pb-24">
                
                {/* Simplified Section: Only Set Remark/Alias Note */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-stone-400 font-semibold text-xs tracking-wider">设置备注</span>
                    <span className="text-[10px] text-stone-500 font-mono">
                      {weChatRemark.length}/18
                    </span>
                  </div>
                  
                  <div className="relative bg-[#1f2c34] border border-[#2a373f]/60 rounded-xl p-3.5 flex items-center focus-within:border-[#00a884]/60 transition-colors">
                    <input
                      type="text"
                      maxLength={18}
                      value={weChatRemark}
                      onChange={(e) => setWeChatRemark(e.target.value)}
                      placeholder="设置备注名称以在列表中区分..."
                      className="w-full bg-transparent border-none text-white text-xs focus:outline-none focus:ring-0 p-0 font-medium placeholder-stone-500"
                    />
                    {weChatRemark && (
                      <button
                        type="button"
                        onClick={() => setWeChatRemark('')}
                        className="text-stone-500 hover:text-stone-300 animate-in fade-in duration-100 ml-2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-stone-500 leading-normal px-1">
                    默认备注已填充为该用户的真实 MID 姓名。您可以直接修改或点击“确定”进行保存。
                  </p>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* QR CODE OVERLAY (二维码) */}
        <AnimatePresence>
          {isQrCodeScreenOpen && (
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 200 }}
              className="absolute top-[38px] inset-x-0 bottom-0 bg-[#0b141a] text-white z-50 flex flex-col font-sans"
            >
              {/* Header */}
              <div className="h-14 bg-[#121b22] px-4 flex items-center space-x-4 border-b border-[#222d34] flex-none">
                <button 
                  onClick={() => setIsQrCodeScreenOpen(false)}
                  className="p-1 hover:bg-[#202c33] rounded-full text-stone-300 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-white" />
                </button>
                <span className="font-bold text-base text-[#e9edef]">二维码</span>
              </div>

              {/* Tabs */}
              <div className="h-12 bg-[#121b22] flex border-b border-[#222d34] text-sm font-semibold flex-none">
                <button
                  onClick={() => {
                    setActiveQrTab('my-qr');
                    setScannedAcctFound(false);
                  }}
                  className={`flex-1 flex items-center justify-center relative transition-colors ${
                    activeQrTab === 'my-qr' ? 'text-[#00a884]' : 'text-[#8696a0]'
                  }`}
                >
                  我的二维码
                  {activeQrTab === 'my-qr' && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#00a884] rounded-t-full" />
                  )}
                </button>
                <button
                  onClick={() => {
                    setActiveQrTab('scan-qr');
                    setScannedAcctFound(false);
                  }}
                  className={`flex-1 flex items-center justify-center relative transition-colors ${
                    activeQrTab === 'scan-qr' ? 'text-[#00a884]' : 'text-[#8696a0]'
                  }`}
                >
                  扫描二维码
                  {activeQrTab === 'scan-qr' && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#00a884] rounded-t-full" />
                  )}
                </button>
              </div>

              {/* Tab Bodies */}
              <div className="flex-1 flex flex-col justify-start relative overflow-hidden bg-[#0a1014]">
                
                {activeQrTab === 'my-qr' ? (
                  <div className="p-6 flex flex-col items-center justify-center text-center space-y-6 flex-1 overflow-y-auto bg-[#0b141a]">
                    {/* QR Code Presentation Box */}
                    <div className="bg-[#1f2c34] border border-[#2d3a42] rounded-3xl p-6 shadow-2xl w-full max-w-[280px] flex flex-col items-center space-y-4">
                      {/* Avatar */}
                      <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-500 to-[#C6F53E] p-0.5 flex flex-none items-center justify-center relative select-none">
                        <div className="w-full h-full bg-[#111] rounded-full flex items-center justify-center">
                          <span className="font-extrabold text-sm text-[#C6F53E]">
                            {userName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <div className="text-center">
                        <h4 className="text-white font-bold text-sm tracking-tight">{userName}</h4>
                        <p className="text-[10px] text-[#8696a0] mt-0.5 font-mono">{userMidId}</p>
                      </div>

                      {/* Mockup QR Code Frame with custom stylish pattern */}
                      <div className="bg-white p-3.5 rounded-2xl shadow-inner w-44 h-44 flex flex-col justify-center items-center relative overflow-hidden">
                        <svg className="w-full h-full text-stone-900" viewBox="0 0 100 100">
                          {/* Outer QR Borders */}
                          <rect x="10" y="10" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="14" y="14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" />
                          <rect x="18" y="18" width="6" height="6" fill="currentColor" />

                          <rect x="68" y="10" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="72" y="14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" />
                          <rect x="76" y="18" width="6" height="6" fill="currentColor" />

                          <rect x="10" y="68" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="14" y="72" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" />
                          <rect x="18" y="76" width="6" height="6" fill="currentColor" />

                          {/* Center design element */}
                          <circle cx="50" cy="50" r="10" fill="#00a884" />
                          <rect x="47" y="47" width="6" height="6" fill="white" />

                          {/* Scatter blocks style */}
                          <rect x="40" y="12" width="6" height="6" fill="currentColor" />
                          <rect x="52" y="15" width="8" height="4" fill="currentColor" />
                          <rect x="38" y="24" width="4" height="8" fill="currentColor" />
                          <rect x="48" y="28" width="6" height="6" fill="currentColor" />
                          <rect x="58" y="22" width="6" height="6" fill="currentColor" />
                          <rect x="12" y="42" width="8" height="4" fill="currentColor" />
                          <rect x="25" y="46" width="4" height="12" fill="currentColor" />
                          <rect x="15" y="55" width="6" height="6" fill="currentColor" />
                          <rect x="42" y="74" width="10" height="4" fill="currentColor" />
                          <rect x="55" y="72" width="6" height="6" fill="currentColor" />
                          <rect x="40" y="82" width="4" height="8" fill="currentColor" />
                          <rect x="80" y="45" width="8" height="4" fill="currentColor" />
                          <rect x="72" y="52" width="6" height="6" fill="currentColor" />
                          <rect x="84" y="58" width="4" height="8" fill="currentColor" />
                        </svg>
                      </div>
                    </div>

                    <p className="text-[#8696a0] text-xs max-w-[250px] leading-relaxed">
                      你的二维码是私密的。其他人可以通过扫描此二维码将你添加为联系人。
                    </p>
                  </div>
                ) : (
                  /* Tab 2: SCAN QR SCREEN */
                  <div className="flex-1 flex flex-col justify-between items-center p-6 relative bg-[#0b141a]">
                    
                    {/* Viewfinder Wrapper Container */}
                    <div className="w-full flex-1 flex flex-col items-center justify-center relative">
                      
                      {/* Interactive Viewfinder Box */}
                      <div className="relative w-64 h-64 border border-white/20 rounded-[28px] overflow-hidden flex items-center justify-center shadow-2xl">
                        
                        {/* Beautiful Wooden/Carpet background texture mockup behind frame */}
                        <div className="absolute inset-0 bg-stone-900 flex items-center justify-center">
                          {/* Simulated camera noise overlay with nice styling */}
                          <div className="absolute inset-0 bg-[radial-gradient(#1f2c34_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
                          <div className="absolute inset-0 bg-gradient-to-tr from-[#11181e] via-[#0e161a] to-[#202a30]" />
                        </div>

                        {/* Scanner Laser Bar moving up and down */}
                        <div className="absolute left-0 right-0 h-1 bg-[#00a884] top-0 animate-[bounce_2.5s_infinite] shadow-[0_0_15px_#00a884] z-10" />

                        {/* White/Green styled focus corner indicators */}
                        <div className="absolute top-4 left-4 w-6 h-6 border-t-4 border-l-4 border-[#00a884] rounded-tl-lg" />
                        <div className="absolute top-4 right-4 w-6 h-6 border-t-4 border-r-4 border-[#00a884] rounded-tr-lg" />
                        <div className="absolute bottom-4 left-4 w-6 h-6 border-b-4 border-l-4 border-[#00a884] rounded-bl-lg" />
                        <div className="absolute bottom-4 right-4 w-6 h-6 border-b-4 border-r-4 border-[#00a884] rounded-br-lg" />

                        {/* Floating help / scan indicator inside glass frame */}
                        <div className="z-10 flex flex-col items-center justify-center p-4 bg-black/40 rounded-2xl max-w-[200px] text-center backdrop-blur-xs">
                          {scannedAcctFound ? (
                            <CheckCheck className="w-8 h-8 text-[#00a884] animate-bounce" />
                          ) : (
                            <Camera className="w-8 h-8 text-white/50 animate-pulse" />
                          )}
                          <span className="text-[10px] text-white/80 mt-2 font-medium">将二维码对准取景框</span>
                        </div>
                      </div>

                      {/* Small text indicator */}
                      <p className="text-[#8696a0] text-xs mt-5 text-center leading-relaxed">
                        将二维码对准取景框，即可自动扫描。
                      </p>

                      {/* Trigger buttons for different types of registration */}
                      {!scannedAcctFound && (
                        <div className="flex flex-col gap-2.5 mt-5 select-none w-full max-w-[270px]">
                          <button
                            type="button"
                            onClick={() => {
                              setScannedUser({
                                id: 'jack_ding',
                                name: '丁建国 (Jack Ding)',
                                midId: 'MID:6E1A8B4D',
                                phone: '+86 134 2633 8885',
                                email: 'jack.ding@meridian.org',
                                avatarBg: 'bg-emerald-800',
                                initials: 'JD'
                              });
                              setScannedAcctFound(true);
                            }}
                            className="w-full px-4.5 py-3 bg-[#121b22] hover:bg-[#1f2c34] active:bg-[#1f2c34]/80 border border-[#2d3a42] rounded-2xl text-stone-200 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                          >
                            <QrCode className="w-4 h-4 text-[#00a884]" />
                            <span>模拟扫码 (手机注册): 丁建国</span>
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => {
                              setScannedUser({
                                id: 'emma_wood',
                                name: 'Emma Wood',
                                midId: 'MID:4F9C2E1A',
                                email: 'emma.wood@meridian.org',
                                avatarBg: 'bg-indigo-600',
                                initials: 'EW'
                              });
                              setScannedAcctFound(true);
                            }}
                            className="w-full px-4.5 py-3 bg-[#121b22] hover:bg-[#1f2c34] active:bg-[#1f2c34]/80 border border-[#2d3a42] rounded-2xl text-stone-200 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                          >
                            <QrCode className="w-4 h-4 text-[#00a884]" />
                            <span>模拟扫码 (邮箱注册): Emma Wood</span>
                          </button>
                        </div>
                      )}
                    </div>
 
                    {/* Bottom Sliding drawer (sheet) when account found */}
                    <AnimatePresence>
                      {scannedAcctFound && (
                        <>
                          {/* Dismissible backdrop overlay covering the upper areas */}
                          <motion.div
                            key="drawer-backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={() => {
                              setScannedAcctFound(false);
                              setScannedUser(null);
                            }}
                            className="absolute -inset-10 bg-black/60 z-30 cursor-pointer backdrop-blur-[1px]"
                          />
                          <motion.div
                            key="drawer-sheet"
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 22, stiffness: 220 }}
                            className="absolute bottom-0 left-0 right-0 bg-[#121b22] border-t border-[#2a3942] rounded-t-3xl p-5 space-y-4 shadow-[0_-8px_30px_rgba(0,0,0,0.6)] z-40 flex flex-col"
                            onClick={(e) => e.stopPropagation()}
                          >
                          {/* Pull Bar */}
                          <div className="w-10 h-1 bg-[#374248] rounded-full mx-auto" />
 
                          {/* Drawer Header */}
                          <h4 className="text-xs text-[#8696a0] font-semibold mt-1">已找到 MID 账户</h4>
 
                          {/* Contact Display Area (THE UPPER PORTION CLICKABLE AS REQUESTED BY USER) */}
                          <div 
                            onClick={handleDirectChatJackDing}
                            className="bg-[#1f2c34]/50 border border-[#2d3a42]/60 hover:bg-[#1f2c34] p-4 rounded-2xl flex items-center justify-between cursor-pointer transition-all active:scale-99 group text-left"
                            title="点击直接打开聊天框"
                          >
                            <div className="flex items-center space-x-3.5">
                              {/* Left avatar with Letter */}
                              <div className={`w-11 h-11 rounded-full ${scannedUser?.avatarBg || 'bg-emerald-800'} flex items-center justify-center font-extrabold text-white text-base select-none shrink-0 border border-emerald-500/10`}>
                                {scannedUser?.initials || 'J'}
                              </div>
                              {/* Name / User detail stack */}
                              <div className="flex flex-col">
                                <span className="text-white text-sm font-bold tracking-tight group-hover:text-[#00e676] transition-colors">
                                  {scannedUser?.name || '丁建国 (Jack Ding)'}
                                </span>
                                <span className="text-[#00e676] font-mono text-[10px] mt-0.5 font-bold tracking-wider">
                                  {scannedUser?.midId || 'MID:6E1A8B4D'}
                                </span>
                                <span className="text-[#8696a0] text-xs font-normal mt-0.5">
                                  通过安全二维码扫描查找
                                </span>
                              </div>
                            </div>
                            
                            {/* Tap badge has been removed as requested by user to de-clutter */}
                          </div>
 
                          {/* 2 Constant Action Buttons for Adding Friend vs starting direct conversation */}
                          <div className="flex gap-3 pt-1">
                            <button
                              onClick={handleDirectChatJackDing}
                              className="flex-1 py-3.5 bg-[#202c33] hover:bg-[#2c3d47] text-white font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer text-center select-none shadow-md flex items-center justify-center gap-1.5"
                            >
                              <MessageSquare className="w-4 h-4 text-[#00a884]" />
                              发起聊天
                            </button>

                            {contacts.some(c => c.id === (scannedUser?.id || 'jack_ding')) ? (
                              <button
                                disabled
                                className="flex-1 py-3.5 bg-[#202c33]/80 border border-[#2d3a42]/30 text-[#8696a0] font-extrabold text-xs tracking-wider rounded-xl cursor-default text-center select-none flex items-center justify-center gap-1.5"
                              >
                                <CheckCheck className="w-4 h-4 text-[#00a884]" />
                                已是好友
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  const targetUser = scannedUser || {
                                    id: 'jack_ding',
                                    name: '丁建国 (Jack Ding)',
                                    midId: 'MID:6E1A8B4D',
                                    phone: '+86 134 2633 8885',
                                    avatarBg: 'bg-emerald-800',
                                    initials: 'JD'
                                  };
                                  setWeChatAddFlow({
                                    isOpen: true,
                                    contactId: targetUser.id,
                                    contactName: targetUser.name,
                                    remark: targetUser.name,
                                    verificationMsg: `我是${userName}`,
                                    tags: [],
                                    selectedPermission: 'all',
                                    source: 'qr',
                                    rawProfile: targetUser
                                  });
                                }}
                                className="flex-1 py-3.5 bg-[#00a884] hover:bg-[#00c99e] text-[#0b141a] font-extrabold text-xs tracking-wider rounded-xl transition-all cursor-pointer text-center select-none shadow-md flex items-center justify-center gap-1.5"
                              >
                                <UserPlus className="w-4 h-4" />
                                <span>添加到联系人</span>
                              </button>
                            )}
                          </div>
                        </motion.div>
                        </>
                      )}
                    </AnimatePresence>

                  </div>
                )}

              </div>

            </motion.div>
          )}
        </AnimatePresence>

        {/* WHATSAPP DIALOG: PHONE NUMBER VERIFICATION ERROR / UNREGISTERED */}
        <AnimatePresence>
          {phoneVerifAlert && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] z-[150] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ duration: 0.12, ease: 'easeOut' }}
                className="w-full max-w-[285px] bg-[#222d34] rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.6)] p-5.5 text-left select-none relative font-sans border border-[#2d3a42]"
              >
                {/* Title */}
                <h3 className="text-[#e9edef] font-semibold text-base mb-2.5 leading-snug">
                  {phoneVerifAlert.type === 'invalid_format' ? '号码不正确' : '无法添加联系人'}
                </h3>
                
                {/* Content */}
                <p className="text-[#8696a0] text-[12.5px] leading-relaxed mb-5">
                  {phoneVerifAlert.type === 'invalid_format' ? (
                    '您输入的电话号码由于包含无效字符或长度不符合规范，无法添加。请检查国家/地区代码和号码长度后重试。'
                  ) : (
                    <>
                      电话号码 <span className="text-[#00e676] font-semibold font-mono">{phoneVerifAlert.fullNumber}</span> 未注册 WhatsApp。
                    </>
                  )}
                </p>

                {/* Flat Action Buttons */}
                <div className="flex items-center justify-end space-x-1">
                  {phoneVerifAlert.type === 'unregistered' && (
                    <button
                      onClick={() => {
                        alert(`已复制邀请链接到剪贴板，并准备通过短信将 WhatsApp 邀请发送至 ${phoneVerifAlert.fullNumber}！`);
                        setPhoneVerifAlert(null);
                      }}
                      className="px-4 py-2 text-xs font-bold text-[#00a884] hover:bg-white/5 active:bg-white/10 rounded-lg transition-colors cursor-pointer uppercase"
                    >
                      邀请对方
                    </button>
                  )}
                  <button
                    onClick={() => setPhoneVerifAlert(null)}
                    className="px-4 py-2 text-xs font-bold text-[#00a884] hover:bg-white/5 active:bg-white/10 rounded-lg transition-colors cursor-pointer uppercase"
                  >
                    确定
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </main>

    </div>
  );
}
