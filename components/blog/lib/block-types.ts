export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'image'
  | 'video'
  | 'audio'
  | 'button'
  | 'columns'
  | 'divider'
  | 'spacer'
  | 'blockquote'
  | 'callout'
  | 'faq'
  | 'toc'
  | 'backlink'
  | 'embed';

export interface BlockMeta {
  fontSize?: string;
  fontFamily?: string;
  color?: string;
  alignment?: 'left' | 'center' | 'right' | 'justify';
  spacing?: number;
  width?: string;
  [key: string]: any;
}

export interface BlockContent {
  [key: string]: any;
}

export interface BlogBlock {
  id: string;
  type: BlockType;
  order: number;
  content: BlockContent;
  meta: BlockMeta;
}

export interface BlogSeoMeta {
  metaTitle?: string;
  metaDescription?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterCard?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  noFollow?: boolean;
  schemaType?: string;
  customJsonLd?: string;
}

export const BLOCK_TYPES: Array<{
  type: BlockType;
  label: string;
  icon: string;
  description: string;
}> = [
  { type: 'heading', label: 'Heading', icon: 'Header', description: 'H1-H6 headings' },
  { type: 'paragraph', label: 'Paragraph', icon: 'Type', description: 'Body text' },
  { type: 'image', label: 'Image', icon: 'Image', description: 'Image with alt text' },
  { type: 'video', label: 'Video', icon: 'Video', description: 'Video embed' },
  { type: 'audio', label: 'Audio', icon: 'Music2', description: 'Audio with transcript' },
  { type: 'button', label: 'Button', icon: 'Maximize2', description: 'CTA button' },
  { type: 'columns', label: 'Columns', icon: 'Layout', description: 'Multi-column layout' },
  { type: 'divider', label: 'Divider', icon: 'Minus', description: 'Visual separator' },
  { type: 'spacer', label: 'Spacer', icon: 'Minimize2', description: 'Vertical spacing' },
  { type: 'blockquote', label: 'Blockquote', icon: 'Quote', description: 'Pull quote' },
  { type: 'callout', label: 'Callout', icon: 'AlertTriangle', description: 'Info box' },
  { type: 'faq', label: 'FAQ', icon: 'HelpCircle', description: 'Question & answer' },
  { type: 'toc', label: 'Table of Contents', icon: 'List', description: 'Auto ToC from headings' },
  { type: 'backlink', label: 'Backlink', icon: 'Link', description: 'Internal link' },
  { type: 'embed', label: 'Embed', icon: 'ExternalLink', description: 'External embed' },
];

export const DEFAULT_BLOCK_META: BlockMeta = {
  fontSize: 'md',
  fontFamily: 'inherit',
  color: 'inherit',
  alignment: 'left',
  spacing: 0,
  width: 'full',
};

export function createBlock(type: BlockType, order: number): BlogBlock {
  const id = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const baseContent: BlockContent = {};

  switch (type) {
    case 'heading':
      baseContent.text = '';
      baseContent.level = 2;
      break;
    case 'paragraph':
      baseContent.text = '';
      break;
    case 'image':
      baseContent.src = '';
      baseContent.altText = '';
      baseContent.caption = '';
      baseContent.alignment = 'center';
      baseContent.width = 'full';
      break;
    case 'video':
      baseContent.src = '';
      baseContent.poster = '';
      baseContent.captions = '';
      break;
    case 'audio':
      baseContent.src = '';
      baseContent.transcript = '';
      break;
    case 'button':
      baseContent.text = 'Button';
      baseContent.url = '';
      baseContent.style = 'primary';
      baseContent.alignment = 'center';
      break;
    case 'columns':
      baseContent.colCount = 2;
      baseContent.columns = [
        { blocks: [] },
        { blocks: [] },
      ];
      break;
    case 'divider':
      baseContent.style = 'solid';
      break;
    case 'spacer':
      baseContent.height = '2rem';
      break;
    case 'blockquote':
      baseContent.text = '';
      baseContent.attribution = '';
      break;
    case 'callout':
      baseContent.text = '';
      baseContent.type = 'info';
      break;
    case 'faq':
      baseContent.question = '';
      baseContent.answer = '';
      break;
    case 'toc':
      baseContent.headingLevels = [1, 2, 3];
      break;
    case 'backlink':
      baseContent.url = '';
      baseContent.text = '';
      baseContent.rel = 'dofollow';
      break;
    case 'embed':
      baseContent.url = '';
      baseContent.provider = 'custom';
      break;
  }

  return {
    id,
    type,
    order,
    content: baseContent,
    meta: { ...DEFAULT_BLOCK_META },
  };
}

export function getDefaultContentForType(type: BlockType): BlockContent {
  switch (type) {
    case 'heading': return { text: '', level: 2 };
    case 'paragraph': return { text: '' };
    case 'image': return { src: '', altText: '', caption: '', alignment: 'center', width: 'full' };
    case 'video': return { src: '', poster: '', captions: '' };
    case 'audio': return { src: '', transcript: '' };
    case 'button': return { text: 'Button', url: '', style: 'primary', alignment: 'center' };
    case 'columns': return { colCount: 2, columns: [{ blocks: [] }, { blocks: [] }] };
    case 'divider': return { style: 'solid' };
    case 'spacer': return { height: '2rem' };
    case 'blockquote': return { text: '', attribution: '' };
    case 'callout': return { text: '', type: 'info' };
    case 'faq': return { question: '', answer: '' };
    case 'toc': return { headingLevels: [1, 2, 3] };
    case 'backlink': return { url: '', text: '', rel: 'dofollow' };
    case 'embed': return { url: '', provider: 'custom' };
    default: return {};
  }
}

export function extractPlainText(blocks: BlogBlock[]): string {
  return blocks
    .map((b) => {
      if (b.type === 'heading' || b.type === 'paragraph') {
        return b.content.text || '';
      }
      if (b.type === 'image') return b.content.altText || '';
      if (b.type === 'blockquote') return b.content.text || '';
      if (b.type === 'callout') return b.content.text || '';
      if (b.type === 'faq') return `${b.content.question} ${b.content.answer}`;
      if (b.type === 'backlink') return b.content.text || '';
      if (b.type === 'button') return b.content.text || '';
      return '';
    })
    .join(' ');
}

export function countImagesWithoutAlt(blocks: BlogBlock[]): { count: number; total: number } {
  const images = blocks.filter((b) => b.type === 'image');
  const withoutAlt = images.filter((b) => !b.content.altText);
  return { count: withoutAlt.length, total: images.length };
}

export function getHeadingLevels(blocks: BlogBlock[]): number[] {
  return blocks
    .filter((b) => b.type === 'heading' && b.content.level)
    .map((b) => b.content.level);
}

export function estimateReadTime(text: string): number {
  const wordsPerMinute = 200;
  const words = text.trim().split(/\s+/).filter((w) => w.length > 0).length;
  return Math.ceil(words / wordsPerMinute) || 1;
}
