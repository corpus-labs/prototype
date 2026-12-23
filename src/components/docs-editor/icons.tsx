// The editor's icon set, in one place so the library can change without
// touching the components. Glyphs come from Heroicons' outline weight.
// Heroicons has no heading glyphs, so those are an H at the size of the heading.
import * as React from "react";
import {
  ArrowDownIcon as HeroArrowDown,
  ArrowLeftIcon as HeroArrowLeft,
  ArrowRightIcon as HeroArrowRight,
  ArrowTopRightOnSquareIcon,
  ArrowUpIcon as HeroArrowUp,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  Bars3BottomLeftIcon,
  Bars3BottomRightIcon,
  Bars3Icon,
  BoldIcon as HeroBold,
  ChatBubbleBottomCenterTextIcon,
  CheckIcon as HeroCheck,
  ChevronDownIcon as HeroChevronDown,
  ChevronUpIcon as HeroChevronUp,
  ClipboardDocumentCheckIcon,
  CodeBracketIcon,
  CodeBracketSquareIcon,
  DocumentPlusIcon,
  DocumentTextIcon,
  EllipsisHorizontalIcon,
  EllipsisVerticalIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  ItalicIcon as HeroItalic,
  LightBulbIcon,
  LinkIcon as HeroLink,
  LinkSlashIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  MinusIcon as HeroMinus,
  PhotoIcon,
  PlusIcon as HeroPlus,
  QueueListIcon,
  Square2StackIcon,
  StrikethroughIcon as HeroStrike,
  TableCellsIcon,
  TrashIcon as HeroTrash,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import { cn } from "@/lib/utils";

export type EditorIcon = React.ComponentType<{ className?: string }>;

/** A letterform icon: the same 16px box the SVG icons fill, so rows stay aligned. */
function Glyph({ size, className }: { size: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-4 shrink-0 select-none place-items-center font-semibold", className)}
      style={{ fontSize: size, lineHeight: 1 }}
    >
      H
    </span>
  );
}

export const TextIcon: EditorIcon = Bars3BottomLeftIcon;
export const HeadingIcon: EditorIcon = ({ className }) => <Glyph size={15} className={className} />;
export const SubheadingIcon: EditorIcon = ({ className }) => (
  <Glyph size={12.5} className={className} />
);
export const SmallHeadingIcon: EditorIcon = ({ className }) => (
  <Glyph size={10} className={className} />
);
export const BoldIcon: EditorIcon = HeroBold;
export const ItalicIcon: EditorIcon = HeroItalic;
export const StrikeIcon: EditorIcon = HeroStrike;
export const CodeIcon: EditorIcon = CodeBracketIcon;
export const CodeBlockIcon: EditorIcon = CodeBracketSquareIcon;
export const LinkIcon: EditorIcon = HeroLink;
export const BulletListIcon: EditorIcon = Bars3Icon;
export const OrderedListIcon: EditorIcon = QueueListIcon;
export const TaskListIcon: EditorIcon = ClipboardDocumentCheckIcon;
export const QuoteIcon: EditorIcon = ChatBubbleBottomCenterTextIcon;
export const DividerIcon: EditorIcon = HeroMinus;
export const TableIcon: EditorIcon = TableCellsIcon;
export const ImageIcon: EditorIcon = PhotoIcon;
export const ImagePlusIcon: EditorIcon = PhotoIcon;
export const PhotoAltIcon: EditorIcon = PhotoIcon;
export const PlusIcon: EditorIcon = HeroPlus;
export const UndoIcon: EditorIcon = ArrowUturnLeftIcon;
export const RedoIcon: EditorIcon = ArrowUturnRightIcon;
export const TrashIcon: EditorIcon = HeroTrash;
export const CopyIcon: EditorIcon = Square2StackIcon;
export const ChevronDownIcon: EditorIcon = HeroChevronDown;
export const ChevronUpIcon: EditorIcon = HeroChevronUp;
export const ArrowUpIcon: EditorIcon = HeroArrowUp;
export const ArrowDownIcon: EditorIcon = HeroArrowDown;
export const FileTextIcon: EditorIcon = DocumentTextIcon;
export const AlignLeftIcon: EditorIcon = Bars3BottomLeftIcon;
export const AlignCenterIcon: EditorIcon = Bars3Icon;
export const AlignRightIcon: EditorIcon = Bars3BottomRightIcon;
export const OpenIcon: EditorIcon = ArrowTopRightOnSquareIcon;
export const SearchIcon: EditorIcon = MagnifyingGlassIcon;
export const CheckIcon: EditorIcon = HeroCheck;
export const XIcon: EditorIcon = XMarkIcon;
export const ArrowLeftIcon: EditorIcon = HeroArrowLeft;
export const ArrowRightIcon: EditorIcon = HeroArrowRight;
export const MoreIcon: EditorIcon = EllipsisHorizontalIcon;
export const MoreVerticalIcon: EditorIcon = EllipsisVerticalIcon;
export const UnlinkIcon: EditorIcon = LinkSlashIcon;
export const NewPageIcon: EditorIcon = DocumentPlusIcon;
export const NoteIcon: EditorIcon = InformationCircleIcon;
export const TipIcon: EditorIcon = LightBulbIcon;
export const ImportantIcon: EditorIcon = MegaphoneIcon;
export const WarningIcon: EditorIcon = ExclamationTriangleIcon;
export const CautionIcon: EditorIcon = ExclamationCircleIcon;

/** Six dots. Heroicons draws a grip as three, which reads as a menu, not a handle. */
export const GripIcon: EditorIcon = ({ className }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden className={cn("size-4", className)}>
    {[4, 8, 12].flatMap((y) => [
      <circle key={`l${y}`} cx="5.75" cy={y} r="1.15" />,
      <circle key={`r${y}`} cx="10.25" cy={y} r="1.15" />,
    ])}
  </svg>
);
