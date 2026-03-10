"use client";

import Link from "next/link";
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Epic } from "@/types/epic";

const columnHelper = createColumnHelper<Epic>();

const columns = [
  columnHelper.accessor("id", {
    header: "ID",
    cell: (info) => <span className="font-mono text-xs">{info.getValue().slice(0, 8)}</span>,
  }),
  columnHelper.accessor("title", {
    header: "Name",
    cell: (info) => (
      <Link href={`/epics/${info.row.original.id}`} className="hover:text-[var(--lx-gold)]">
        {info.getValue()}
      </Link>
    ),
  }),
  columnHelper.accessor("initiativeType", { header: "Type", cell: (info) => info.getValue() ?? "-" }),
  columnHelper.accessor("stage", { header: "Stage", cell: (info) => info.getValue().replaceAll("_", " ") }),
  columnHelper.accessor("owner", { header: "Owner", cell: (info) => info.getValue() ?? "-" }),
  columnHelper.accessor("priority", {
    header: "Priority",
    cell: (info) => <PriorityBadge priority={info.getValue()} />,
  }),
  columnHelper.accessor("maturityScore", {
    header: "AI Score",
    cell: (info) => <ScoreBadge score={info.getValue()} />,
  }),
  columnHelper.display({
    id: "approvalStatus",
    header: "Approval",
    cell: (info) => <StatusBadge status={info.row.original.stage === "INITIATIVE_BOARD" ? "APPROVED" : "PENDING"} />,
  }),
  columnHelper.accessor("createdAt", {
    header: "Created At",
    cell: (info) => (info.getValue() ? new Date(info.getValue() as string).toLocaleDateString("en-US") : "-"),
  }),
];

export const InitiativesTable = ({ data }: { data: Epic[] }) => {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <section className="section-card p-4">
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="preview-table">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={8}>No initiatives found.</td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
