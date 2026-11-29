import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bird, Edit3, LogIn, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  createBird,
  deleteBird,
  fetchSpeciesList,
  fetchUserBirds,
  updateBird,
  type BirdMutationPayload,
} from '../services/api';
import { BirdFormDialog } from '../components/BirdFormDialog';
import { ProtectedBirdPhoto } from '../components/ProtectedBirdPhoto';
import { SpeciesVisual } from '../components/SpeciesVisual';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/fields';
import { Skeleton } from '../components/ui/dialog';
import type { UserBird } from '../types/birdcare';

const CONDITION_FILTERS = [
  'Semua',
  'Prima',
  'Siap Lomba',
  'Birahi',
  'Mabung',
  'Kurang Fit',
];

export const MyBirdsPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [condition, setCondition] = useState('Semua');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBird, setEditingBird] = useState<UserBird | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const {
    data: birdsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, search, condition, page],
    queryFn: () =>
      fetchUserBirds({
        search: search || undefined,
        condition,
        page,
        pageSize: 12,
      }),
    enabled: Boolean(firebaseUser),
  });

  const { data: speciesData } = useQuery({
    queryKey: ['species', 'all-for-form'],
    queryFn: () => fetchSpeciesList({ page: 1, pageSize: 50 }),
    staleTime: 1000 * 60 * 15,
  });

  const createMutation = useMutation({
    mutationFn: (payload: BirdMutationPayload) => createBird(payload),
    onSuccess: () => {
      toast.success('Burung berhasil ditambahkan ke koleksi Anda.');
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      setDialogOpen(false);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menambahkan burung.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<BirdMutationPayload> }) =>
      updateBird(id, payload),
    onSuccess: () => {
      toast.success('Data burung berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      setDialogOpen(false);
      setEditingBird(null);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui burung.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteBird(id),
    onSuccess: () => {
      toast.success('Burung berhasil dihapus dari koleksi.');
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      setDeletingId(null);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus burung.');
      setDeletingId(null);
    },
  });

  if (!isAuthReady) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
          <Bird className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Masuk untuk Mengelola Koleksi Burung
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Setiap catatan burung, nomor ring, dan setelan rawatan Anda tersimpan secara
          pribadi dan terisolasi per akun pengguna.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
            <LogIn className="h-4 w-4" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </Button>
        </div>
      </Card>
    );
  }

  const totalPages = birdsData ? Math.max(1, Math.ceil(birdsData.total / birdsData.pageSize)) : 1;

  return (
    <div className="space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Koleksi Burung Saya
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Kelola identitas, karakter, kondisi harian, dan kesiapan gantangan tiap burung.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingBird(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Burung</span>
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D9184]" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama burung, ring, atau spesies..."
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
          {CONDITION_FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setCondition(item);
                setPage(1);
              }}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                condition === item
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Content States */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-sm font-medium text-[#B91C1C]">
            {error instanceof Error ? error.message : 'Gagal memuat koleksi burung.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Coba Lagi
          </Button>
        </Card>
      ) : !birdsData || birdsData.items.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
            <Bird className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            {search || condition !== 'Semua'
              ? 'Tidak ada burung yang cocok dengan filter'
              : 'Koleksi burung Anda masih kosong'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
            {search || condition !== 'Semua'
              ? 'Coba ubah kata kunci pencarian atau pilih filter kondisi Semua.'
              : 'Mulai catat burung kesayangan Anda agar penjemuran, pakan, dan kondisi kesehatannya terpantau rapi.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {(search || condition !== 'Semua') && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setCondition('Semua');
                }}
              >
                Reset Filter
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingBird(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Burung Pertama</span>
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {birdsData.items.map((bird) => (
              <Card key={bird.id} className="flex flex-col justify-between overflow-hidden">
                <Link
                  to={`/burung-saya/${bird.id}`}
                  className="block aspect-[16/10] w-full overflow-hidden bg-[#F1F5F0] dark:bg-[#1A2D23]"
                >
                  {bird.primaryPhotoUrl ? (
                    <ProtectedBirdPhoto
                      src={bird.primaryPhotoUrl}
                      alt={`Foto ${bird.name}`}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  ) : (
                    <SpeciesVisual
                      commonName={bird.species.commonName}
                      scientificName={bird.species.scientificName}
                      imageUrl={bird.species.imageUrl}
                      accentTone={bird.species.accentTone}
                      className="h-full w-full"
                    />
                  )}
                </Link>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/burung-saya/${bird.id}`}
                          className="block truncate font-display text-xl font-semibold text-[#14241B] hover:text-[#1B4332] dark:text-[#F2F5F0] dark:hover:text-[#52B788]"
                        >
                          {bird.name}
                        </Link>
                        <Link
                          to={`/spesies/${bird.species.slug}`}
                          className="mt-0.5 inline-block text-xs font-medium text-[#1B4332] hover:underline dark:text-[#52B788]"
                        >
                          {bird.species.commonName}
                        </Link>
                      </div>
                      {bird.isCompetitionReady && (
                        <span className="text-xs font-semibold text-[#B58328] whitespace-nowrap shrink-0 dark:text-[#D4A64A]">
                          Siap Lomba
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      <span>{bird.gender}</span>
                      {bird.ageMonths !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{bird.ageMonths} bln</span>
                        </>
                      )}
                      {bird.ringNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Ring {bird.ringNumber}</span>
                        </>
                      )}
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-[#DDE5DC] pt-3 text-xs text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
                      <p>
                        <strong className="text-[#14241B] dark:text-[#F2F5F0]">
                          Kondisi:
                        </strong>{' '}
                        {bird.conditionStatus} · Karakter {bird.temperament}
                      </p>
                      <p>
                        <strong className="text-[#14241B] dark:text-[#F2F5F0]">
                          Target Jemur:
                        </strong>{' '}
                        <span className="font-mono tabular-nums">
                          {bird.sunbathingMinutes ?? bird.species.recommendedSunMinutes}
                        </span>{' '}
                        menit
                      </p>
                      {bird.customCareNotes && (
                        <p className="line-clamp-2 italic">{bird.customCareNotes}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                    <Link
                      to={`/burung-saya/${bird.id}`}
                      className="text-xs font-semibold text-[#1B4332] hover:underline dark:text-[#52B788]"
                    >
                      Profil Lengkap →
                    </Link>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingBird(bird);
                          setDialogOpen(true);
                        }}
                      >
                        <Edit3 className="h-4 w-4" />
                        <span>Edit</span>
                      </Button>
                      {deletingId === bird.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteMutation.mutate(bird.id)}
                            disabled={deleteMutation.isPending}
                          >
                            Hapus
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDeletingId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingId(bird.id)}
                          className="text-[#B91C1C] hover:text-[#991B1B]"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Hapus</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
              <p className="text-xs text-[#52665A] tabular-nums dark:text-[#9EB3A6]">
                Halaman {page} dari {totalPages} · Total {birdsData.total} burung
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

      <BirdFormDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingBird(null);
        }}
        speciesList={speciesData?.items ?? []}
        editingBird={editingBird}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmitForm={async (payload) => {
          if (editingBird) {
            await updateMutation.mutateAsync({ id: editingBird.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
        }}
      />
    </div>
  );
};
