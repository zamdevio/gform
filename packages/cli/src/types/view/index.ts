export type PersonaRow = {
  index: number;
  /** `Question=value` fragments for one zip slot. */
  cells: string[];
};

export type PoolRow = {
  label: string;
  length: number;
};
