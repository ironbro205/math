
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  subItems?: string[];
}

export interface ToolbarItem {
  id: string;
  icon: string;
  label: string;
}
