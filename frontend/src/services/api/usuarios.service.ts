import { ArtisanProfile, PublicArtisanProfile } from '../../types/usuario';
import { getUserScopedStorageKey, getUserStorageKeyForId, readSessionStorageUser } from './user-storage';
import { saveStoredSession } from './auth-session';
import { apiFetch, isApiConfigured } from './client';
import { getCurrentUser } from './auth.service';

const PROFILE_STORAGE_KEY = 'origem:artisan-profile';

type PersistedArtisanProfile = PublicArtisanProfile & Pick<
	ArtisanProfile,
	'address' | 'addressNumber' | 'addressComplement'
>;

type ArtisanAddress = Pick<ArtisanProfile, 'address' | 'addressNumber' | 'addressComplement'>;

function getProfileStorageKey(): string {
	const user = readSessionStorageUser();
	return user
		? getUserStorageKeyForId(PROFILE_STORAGE_KEY, user.artisanId || user.id)
		: getUserScopedStorageKey(PROFILE_STORAGE_KEY);
}

export function formatPhone(value: string): string {
	const digits = value.replace(/\D/g, '').slice(0, 11);
	if (!digits) return '';

	const areaCode = digits.slice(0, 2);
	if (digits.length <= 2) return `(${areaCode}`;

	const isMobile = digits.length > 10 || digits[2] === '9';
	const subscriber = digits.slice(2);
	const firstPartLength = isMobile ? 5 : 4;
	const firstPart = subscriber.slice(0, firstPartLength);
	const secondPart = subscriber.slice(firstPartLength);

	return `(${areaCode}) ${firstPart}${secondPart ? `-${secondPart}` : ''}`;
}

const defaultProfile: ArtisanProfile = {
	name: '',
	email: '',
	phone: '',
	address: '',
	addressNumber: '',
	addressComplement: '',
	city: '',
	state: '',
	bio: 'A cultura pop estava na arte, agora a arte está na cultura pop',
	avatarImage: '',
};

export function readArtisanProfile(): ArtisanProfile {
	if (typeof window === 'undefined') return defaultProfile;

	try {
		const user = readSessionStorageUser();
		const profileKey = getProfileStorageKey();
		let savedProfile = JSON.parse(localStorage.getItem(profileKey) ?? '{}') as Partial<ArtisanProfile>;
		if (!savedProfile.name && user?.email) {
			const legacyProfile = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) ?? 'null') as Partial<ArtisanProfile> | null;
			if (legacyProfile?.email?.trim().toLowerCase() === user.email.trim().toLowerCase()) {
				savedProfile = legacyProfile;
				localStorage.setItem(profileKey, JSON.stringify(legacyProfile));
				localStorage.removeItem(PROFILE_STORAGE_KEY);
			}
		}
		return {
			...defaultProfile,
			...savedProfile,
			name: savedProfile.name || user?.name || defaultProfile.name,
			email: user?.email || savedProfile.email || defaultProfile.email,
			phone: formatPhone(savedProfile.phone ?? ''),
		};
	} catch {
		const user = readSessionStorageUser();
		return { ...defaultProfile, name: user?.name ?? '', email: user?.email ?? '' };
	}
}

export async function fetchArtisanProfile(): Promise<ArtisanProfile> {
	if (!isApiConfigured()) return readArtisanProfile();
	const user = await apiFetch<{
		name: string;
		email: string;
		phone: string | null;
		artisan: PersistedArtisanProfile | null;
	}>('/api/usuarios/perfil');
	const localProfile = readArtisanProfile();
	const profile = {
		...localProfile,
		name: user.artisan?.name ?? user.name,
		email: user.email,
		phone: formatPhone(user.artisan?.phone ?? user.phone ?? ''),
		address: user.artisan?.address || localProfile.address,
		addressNumber: user.artisan?.addressNumber || localProfile.addressNumber,
		addressComplement: user.artisan?.addressComplement || localProfile.addressComplement,
		city: user.artisan?.city ?? '',
		state: user.artisan?.state ?? '',
		bio: user.artisan?.bio ?? '',
		avatarImage: user.artisan?.avatarImage ?? '',
	};
	return cacheApiArtisanProfile(profile, localProfile);
}

export function readArtisanProfileForUser(userId: string): PublicArtisanProfile {
	if (typeof window === 'undefined') return { name: '', phone: '', city: '', state: '', bio: '', avatarImage: '' };
	const currentUser = readSessionStorageUser();
	if (currentUser?.id === userId || currentUser?.artisanId === userId) {
		const { name, phone, city, state, bio, avatarImage } = readArtisanProfile();
		return { name, phone, city, state, bio, avatarImage };
	}
	try {
		const profile = JSON.parse(localStorage.getItem(getUserStorageKeyForId(PROFILE_STORAGE_KEY, userId)) ?? '{}') as Partial<ArtisanProfile>;
		return {
			name: profile.name ?? '',
			phone: profile.phone ?? '',
			city: profile.city ?? '',
			state: profile.state ?? '',
			bio: profile.bio ?? '',
			avatarImage: profile.avatarImage ?? '',
		};
	} catch {
		return { name: '', phone: '', city: '', state: '', bio: '', avatarImage: '' };
	}
}

export function updateArtisanProfile(profile: ArtisanProfile): ArtisanProfile {
	const normalizedProfile = { ...profile, phone: formatPhone(profile.phone) };
	localStorage.setItem(getProfileStorageKey(), JSON.stringify(normalizedProfile));
	return normalizedProfile;
}

function cacheApiArtisanProfile(profile: ArtisanProfile, legacyAddress?: ArtisanAddress): ArtisanProfile {
	const normalizedProfile = { ...profile, phone: formatPhone(profile.phone) };
	const storedProfile: Partial<ArtisanProfile> = { ...normalizedProfile };
	delete storedProfile.address;
	delete storedProfile.addressNumber;
	delete storedProfile.addressComplement;

	if (legacyAddress?.address) storedProfile.address = legacyAddress.address;
	if (legacyAddress?.addressNumber) storedProfile.addressNumber = legacyAddress.addressNumber;
	if (legacyAddress?.addressComplement) storedProfile.addressComplement = legacyAddress.addressComplement;

	localStorage.setItem(getProfileStorageKey(), JSON.stringify(storedProfile));
	return normalizedProfile;
}

export async function saveArtisanProfile(profile: ArtisanProfile): Promise<ArtisanProfile> {
	const normalizedProfile = { ...profile, phone: formatPhone(profile.phone) };
	if (isApiConfigured()) {
		await apiFetch('/api/artesoes/perfil', {
			method: 'PATCH',
			body: JSON.stringify({
				name: normalizedProfile.name,
				city: normalizedProfile.city,
				state: normalizedProfile.state,
				phone: normalizedProfile.phone,
				address: normalizedProfile.address,
				addressNumber: normalizedProfile.addressNumber,
				addressComplement: normalizedProfile.addressComplement,
				bio: normalizedProfile.bio,
				avatarImage: normalizedProfile.avatarImage,
			}),
		});
		cacheApiArtisanProfile(normalizedProfile);
	} else {
		updateArtisanProfile(normalizedProfile);
	}
	const sessionUser = getCurrentUser();
	if (sessionUser) saveStoredSession({ ...sessionUser, name: normalizedProfile.name });
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new Event('profile-updated'));
		window.dispatchEvent(new Event('auth-updated'));
	}
	return normalizedProfile;
}
