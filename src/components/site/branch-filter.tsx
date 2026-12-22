'use client';

import { SelectField } from '@/components/ui/field';

type WithBranch = { branch?: string };
export const branchName = (item: WithBranch) => item.branch || '중구청소년센터';

export function BranchFilter({
  items,
  value,
  onChange,
  allowAll = true,
}: {
  items: WithBranch[];
  value: string;
  onChange: (branch: string) => void;
  allowAll?: boolean;
}) {
  const branches = [...new Set(items.map(branchName))];
  const options = branches.map((branch) => ({ label: branch, value: branch }));
  if (allowAll) options.unshift({ label: '전체 지점', value: '' });
  return (
    <SelectField
      label="지점"
      className="w-full sm:max-w-xs"
      value={value}
      onValueChange={onChange}
      options={options}
    />
  );
}
