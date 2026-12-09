import React from 'react';
import {
  ArrowDownLeft,
  Car,
  Film,
  HeartPulse,
  MoreHorizontal,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Utensils,
} from 'lucide-react';
import { CATEGORY_META, ExpenseCategory } from '../types/finance';

export const CategoryIcon: React.FC<{
  category: ExpenseCategory;
  size?: 'sm' | 'md' | 'lg';
}> = ({ category, size = 'md' }) => {
  const meta = CATEGORY_META[category] || CATEGORY_META.other;
  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
        ? 'w-11 h-11 rounded-2xl'
        : 'w-10 h-10 rounded-xl';
  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  const renderGlyph = () => {
    switch (category) {
      case 'groceries':
        return <ShoppingCart className={iconClass} />;
      case 'dining':
        return <Utensils className={iconClass} />;
      case 'transport':
        return <Car className={iconClass} />;
      case 'bills':
        return <Receipt className={iconClass} />;
      case 'shopping':
        return <ShoppingBag className={iconClass} />;
      case 'health':
        return <HeartPulse className={iconClass} />;
      case 'entertainment':
        return <Film className={iconClass} />;
      case 'travel':
        return <Plane className={iconClass} />;
      case 'income':
        return <ArrowDownLeft className={iconClass} />;
      default:
        return <MoreHorizontal className={iconClass} />;
    }
  };

  return (
    <div
      className={`${boxClass} ${meta.softBg} ${meta.textColor} flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {renderGlyph()}
    </div>
  );
};
