import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bird } from 'lucide-react';
import { fetchSpeciesDetail } from '../services/api';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Skeleton } from '../components/ui/dialog';
import { SpeciesVisual } from '../components/SpeciesVisual';

const GUIDE_TABS = [
  { key: 'harian', label: 'Rawatan Harian' },
  { key: 'pakan', label: 'Pakan & Nutrisi' },
  { key: 'jemur-mandi', label: 'Jemur, Mandi & Istirahat' },
  { key: 'kesehatan', label: 'Kesehatan' },
  { key: 'master-lomba', label: 'Pemasteran & Lomba' },
] as const;

type GuideTabKey = (typeof GUIDE_TABS)[number]['key'];

export const SpeciesDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [activeTab, setActiveTab] = useState<GuideTabKey>('harian');

  const { data: species, isLoading, isError, error } = useQuery({
    queryKey: ['species-detail', slug],
    queryFn: () => fetchSpeciesDetail(slug || ''),
    enabled: Boolean(slug),
    staleTime: 1000 * 60 * 10,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isError || !species) {
    return (
      <Card className="p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Spesies tidak ditemukan
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          {error instanceof Error ? error.message : 'Data spesies tidak tersedia.'}
        </p>
        <Link to="/spesies" className="mt-5 inline-block">
          <Button variant="outline">Kembali ke Daftar Spesies</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/spesies"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Semua Spesies</span>
        </Link>

        <Link to="/burung-saya">
          <Button size="sm">
            <Bird className="h-4 w-4" />
            <span>Koleksi Saya</span>
          </Button>
        </Link>
      </div>

      {/* Hero Split */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 items-stretch md:grid-cols-12">
          <div className="md:col-span-5">
            <SpeciesVisual
              commonName={species.commonName}
              scientificName={species.scientificName}
              imageUrl={species.imageUrl}
              accentTone={species.accentTone}
              className="h-full min-h-[240px]"
            />
          </div>
          <div className="flex flex-col justify-between p-6 md:col-span-7 md:p-8">
            <div>
              <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                {species.category} · Tingkat {species.difficultyLevel}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
                {species.commonName}
              </h2>
              <p className="mt-1 text-sm italic text-[#52665A] dark:text-[#9EB3A6]">
                {species.scientificName}
                {species.aliases.length > 0 && ` · Alias: ${species.aliases.join(', ')}`}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#14241B] dark:text-[#F2F5F0]">
                {species.characteristics}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
              <div>
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Rekomendasi Jemur
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                  {species.recommendedSunMinutes} menit
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Pola Mandi Umum
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  {species.recommendedBathFrequency}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Guide Navigation Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
        {GUIDE_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <Card className="p-6 md:p-8">
        {activeTab === 'harian' && (
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Panduan Perawatan Harian
            </h3>
            <p className="text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
              {species.careGuide}
            </p>
          </div>
        )}

        {activeTab === 'pakan' && (
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Panduan Pakan &amp; Ekstra Fooding
            </h3>
            <p className="text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
              {species.feedingGuide}
            </p>
          </div>
        )}

        {activeTab === 'jemur-mandi' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Panduan Penjemuran
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                {species.sunbathingGuide}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Panduan Mandi
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                {species.bathingGuide}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Panduan Istirahat
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                {species.restGuide}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'kesehatan' && (
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pemantauan Kesehatan &amp; Pencegahan
            </h3>
            <p className="text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
              {species.healthGuide}
            </p>
          </div>
        )}

        {activeTab === 'master-lomba' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Panduan Pemasteran
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                {species.masteringGuide}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Persiapan Lomba
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                {species.competitionGuide}
              </p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
