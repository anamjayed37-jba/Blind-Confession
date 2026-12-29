import React, { useState } from 'react';
import type { Gender } from '../shared/types';

export interface AvatarOption {
  id: string;
  label: string;
  gender: Gender;
  imageUrl: string;
  bgClass: string;
}

export const LIGHT_HERO_IMAGE_URL = '/src/assets/images/hero_light_voices_1798537863791.jpg';
export const BOY_GIRL_TALK_URL = '/src/assets/images/illust_boy_girl_talk_1798537949961.jpg';
export const GAMES_LIGHT_URL = '/src/assets/images/illust_games_light_1798537948596.jpg';
export const HERO_IMAGE_URL = '/src/assets/images/hero_midnight_voice_1798537254392.jpg';
export const GAMES_PREVIEW_URL = '/src/assets/images/games_preview_art_1798537256536.jpg';

export const MALE_AVATARS: AvatarOption[] = [
  {
    id: 'male-1',
    label: 'Studio Listener',
    gender: 'male',
    imageUrl: '/src/assets/images/avatar_male_1_1798537254078.jpg',
    bgClass: 'bg-blue-600',
  },
  {
    id: 'male-2',
    label: 'Thinker',
    gender: 'male',
    imageUrl: '/src/assets/images/avatar_male_2_1798537254476.jpg',
    bgClass: 'bg-blue-800',
  },
  {
    id: 'male-3',
    label: 'Sky Wave',
    gender: 'male',
    imageUrl: '/src/assets/images/avatar_male_3_1798538626745.jpg',
    bgClass: 'bg-sky-600',
  },
  {
    id: 'male-4',
    label: 'Layered Flow',
    gender: 'male',
    imageUrl: '/src/assets/images/avatar_male_4_1798538627070.jpg',
    bgClass: 'bg-indigo-700',
  },
  {
    id: 'male-5',
    label: 'Varsity Glasses',
    gender: 'male',
    imageUrl: '/src/assets/images/avatar_male_5_1798538628282.jpg',
    bgClass: 'bg-blue-700',
  },
];

export const FEMALE_AVATARS: AvatarOption[] = [
  {
    id: 'female-1',
    label: 'Late-Night Host',
    gender: 'female',
    imageUrl: '/src/assets/images/avatar_female_1_1798537254759.jpg',
    bgClass: 'bg-rose-400',
  },
  {
    id: 'female-2',
    label: 'Storyteller',
    gender: 'female',
    imageUrl: '/src/assets/images/avatar_female_2_1798537255338.jpg',
    bgClass: 'bg-rose-600',
  },
  {
    id: 'female-3',
    label: 'Long Waves',
    gender: 'female',
    imageUrl: '/src/assets/images/avatar_female_3_1798538626517.jpg',
    bgClass: 'bg-pink-400',
  },
  {
    id: 'female-4',
    label: 'Flower Bob',
    gender: 'female',
    imageUrl: '/src/assets/images/avatar_female_4_1798538629641.jpg',
    bgClass: 'bg-rose-500',
  },
  {
    id: 'female-5',
    label: 'Curly Chic',
    gender: 'female',
    imageUrl: '/src/assets/images/avatar_female_5_1798538629207.jpg',
    bgClass: 'bg-rose-700',
  },
];

export function getAvatarOptions(gender: Gender): AvatarOption[] {
  return gender === 'male' ? MALE_AVATARS : FEMALE_AVATARS;
}

export function getAvatarById(avatarId: string, gender: Gender): AvatarOption {
  const list = getAvatarOptions(gender);
  return list.find((a) => a.id === avatarId) || list[0];
}

export function ProfileAvatar({
  avatarId,
  gender,
  alt,
  className = 'w-16 h-16',
}: {
  avatarId: string;
  gender: Gender;
  alt: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const avatar = getAvatarById(avatarId, gender);

  return (
    <div
      className={`relative overflow-hidden rounded-full shrink-0 ${avatar.bgClass} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={avatar.imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-white font-display font-bold text-lg select-none">
          {alt.trim().charAt(0).toUpperCase() || (gender === 'male' ? 'B' : 'G')}
        </div>
      )}
    </div>
  );
}
