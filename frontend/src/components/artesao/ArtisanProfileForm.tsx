'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { fetchArtisanProfile, formatPhone, readArtisanProfile, saveArtisanProfile } from '../../services/api/usuarios.service';
import { ArtisanProfile } from '../../types/usuario';

export default function ArtisanProfileForm() {
  const [profile, setProfile] = useState<ArtisanProfile>(readArtisanProfile);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [cropSource, setCropSource] = useState('');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffsetX, setCropOffsetX] = useState(0);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [dragStartOffsetX, setDragStartOffsetX] = useState(0);

  useEffect(() => {
    let active = true;
    fetchArtisanProfile()
      .then((savedProfile) => { if (active) setProfile(savedProfile); })
      .catch((error: unknown) => {
        if (active) setSaveError(error instanceof Error ? error.message : 'Não foi possível carregar o perfil.');
      });
    return () => { active = false; };
  }, []);

  function updateField(field: keyof ArtisanProfile, value: string) {
    setProfile((currentProfile) => ({ ...currentProfile, [field]: value }));
    setShowSuccessModal(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setSaveError('');
    try {
      const savedProfile = await saveArtisanProfile(profile);
      setProfile(savedProfile);
      setShowSuccessModal(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar o perfil.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => { setCropSource(String(reader.result)); setCropZoom(1); setCropOffsetX(0); };
    reader.readAsDataURL(file);
    setShowSuccessModal(false);
  }

  function confirmCrop() {
    const image = new Image();
    image.onload = () => {
      const cropSize = Math.min(image.naturalWidth, image.naturalHeight) / cropZoom;
      const sourceOffsetX = (cropOffsetX / 360) * cropSize;
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const sourceX = Math.max(0, Math.min(image.naturalWidth - cropSize, (image.naturalWidth - cropSize) / 2 - sourceOffsetX));
      canvas.getContext('2d')?.drawImage(image, sourceX, (image.naturalHeight - cropSize) / 2, cropSize, cropSize, 0, 0, 600, 600);
      setProfile((currentProfile) => ({ ...currentProfile, avatarImage: canvas.toDataURL('image/jpeg', .9) }));
      setCropSource('');
    };
    image.src = cropSource;
  }

  function startDragging(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragStartX(event.clientX);
    setDragStartOffsetX(cropOffsetX);
  }

  function dragImage(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX === null) return;
    setCropOffsetX(Math.max(-160, Math.min(160, dragStartOffsetX + event.clientX - dragStartX)));
  }

  function stopDragging() {
    setDragStartX(null);
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit}>
      <div className="profile-form-heading"><div><p className="eyebrow">MEU CADASTRO</p><h2>Dados pessoais</h2><p>Atualize seus dados para manter seu perfil sempre correto.</p></div><label className="profile-upload">{profile.avatarImage ? <img src={profile.avatarImage} alt="Prévia da foto do perfil" /> : <span className="profile-initials" aria-hidden="true">LG</span>}<span>Adicionar foto<input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarChange} /></span></label></div>
      <div className="field-grid">
        <label className="field field-wide">Nome completo<input value={profile.name} onChange={(event) => updateField('name', event.target.value)} /></label>
        <label className="field">E-mail<input type="email" value={profile.email} disabled /></label>
        <label className="field">Telefone<input type="tel" inputMode="numeric" autoComplete="tel" maxLength={15} value={profile.phone} onChange={(event) => updateField('phone', formatPhone(event.target.value))} placeholder="(00) 00000-0000" /></label>
        <label className="field field-wide">Endereço<input value={profile.address} onChange={(event) => updateField('address', event.target.value)} placeholder="Rua, avenida, travessa..." /></label>
        <label className="field">Número<input value={profile.addressNumber} onChange={(event) => updateField('addressNumber', event.target.value)} /></label>
        <label className="field">Complemento<input value={profile.addressComplement} onChange={(event) => updateField('addressComplement', event.target.value)} placeholder="Apartamento, bloco, referência..." /></label>
        <label className="field">Cidade<input value={profile.city} onChange={(event) => updateField('city', event.target.value)} /></label>
        <label className="field">Estado<input maxLength={2} value={profile.state} onChange={(event) => updateField('state', event.target.value.toUpperCase())} placeholder="UF" /></label>
      </div>
      <div className="profile-form-footer"><p>As alterações aparecem no seu perfil público após salvar.</p><button type="submit" disabled={isSaving}>{isSaving ? 'Salvando...' : 'Salvar alterações'}</button></div>
      {saveError && <p className="error" role="alert">{saveError}</p>}
      {showSuccessModal && <div className="announcement-success-backdrop" role="presentation"><section className="announcement-success-modal" role="dialog" aria-modal="true" aria-labelledby="profile-success-title"><h2 id="profile-success-title">Cadastro atualizado</h2><p>Seus dados e sua foto de perfil foram atualizados com sucesso.</p><button className="announcement-success-link" type="button" onClick={() => setShowSuccessModal(false)}>Entendi</button></section></div>}
      {cropSource && <div className="crop-modal-backdrop" role="presentation"><section className="crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title"><div className="crop-modal-heading"><div><p className="eyebrow">FOTO DO PERFIL</p><h2 id="crop-title">Ajuste sua imagem</h2><p>Arraste a imagem para os lados e recorte no formato quadrado.</p></div><button className="crop-close" type="button" onClick={() => setCropSource('')} aria-label="Cancelar recorte">×</button></div><div className="crop-preview" onPointerDown={startDragging} onPointerMove={dragImage} onPointerUp={stopDragging} onPointerCancel={stopDragging}><img src={cropSource} alt="Prévia para recorte" style={{ transform: `translateX(${cropOffsetX}px) scale(${cropZoom})` }} /></div><label className="crop-zoom">Zoom<input type="range" min="1" max="2.5" step=".1" value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))} /></label><div className="crop-modal-actions"><button type="button" className="crop-cancel" onClick={() => setCropSource('')}>Cancelar</button><button type="button" onClick={confirmCrop}>Usar esta foto</button></div></section></div>}
    </form>
  );
}