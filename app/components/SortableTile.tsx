'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';

interface SortableTileProps {
  id: string;
  children: ReactNode;
}

/**
 * SortableTile Component
 * 
 * Wrapper component that makes any tile draggable and sortable
 * Implements US5 - drag-and-drop tile reordering
 * 
 * Features:
 * - Visual feedback during drag (opacity, cursor)
 * - Smooth transitions
 * - Keyboard navigation support
 * - Accessible drag handles
 */
export default function SortableTile({ id, children }: SortableTileProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: isDragging ? 'grabbing' : 'grab',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-label={`Draggable tile ${id}. Press space to pick up, arrow keys to move, space again to drop.`}
    >
      {children}
    </div>
  );
}
