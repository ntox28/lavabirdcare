import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { fetchSpeciesList } from '../services/api';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/fields';
import { Skeleton } from '../components/ui/dialog';
import { SpeciesVisual } from '../components/SpeciesVisual';

const CATEGORIES = ['Semua', 'Petarung', 'Ocehan', 'Nektar'];

export const SpeciesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['species', search, category, page],
    queryFn: () =>
      fetchSpeciesList({
        search: search || undefined,
        category,
        page,
        pageSize: 12,
      }),
    staleTime: 1000 * 60 * 5,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
          Ensiklopedia Spesies Burung Kicau
        </h2>
        <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Basis pengetahuan terstruktur langsung dari database untuk pakan, jemur, mandi,
          pemasteran, kesehatan, hingga setelan lomba.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D9184]" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari Murai Batu, Kacer, Kenari..."
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Species Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-72 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-sm font-medium text-[#B91C1C]">
            {error instanceof Error ? error.message : 'Gagal memuat daftar spesies.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Muat Ulang
          </Button>
        </Card>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#52665A]" />
          <h3 className="mt-3 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Spesies tidak ditemukan
          </h3>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Coba kata kunci lain atau ubah kategori filter.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearch('');
              setCategory('Semua');
            }}
            className="mt-4"
          >
            Reset Filter
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((sp) => (
              <Link key={sp.id} to={`/spesies/${sp.slug}`} className="group block">
                <Card className="flex h-full flex-col overflow-hidden transition-colors hover:border-[#1B4332] dark:hover:border-[#52B788]">
                  <SpeciesVisual
                    commonName={sp.commonName}
                    scientificName={sp.scientificName}
                    imageUrl={sp.imageUrl}
                    accentTone={sp.accentTone}
                  />
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {sp.commonName}
                      </h3>
                      <p className="mt-0.5 text-xs italic text-[#52665A] dark:text-[#9EB3A6]">
                        {sp.scientificName}
                      </p>
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                        {sp.characteristics}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#DDE5DC] pt-3 text-xs text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
                      <span>
                        {sp.category} · {sp.difficultyLevel}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#1B4332] dark:text-[#52B788]">
                        Panduan <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
              <p className="text-xs text-[#52665A] tabular-nums dark:text-[#9EB3A6]">
                Halaman {page} dari {totalPages} · {data.total} spesies
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
