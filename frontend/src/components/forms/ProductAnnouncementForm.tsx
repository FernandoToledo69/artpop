'use client';

import { ChangeEvent, FormEvent, useState } from 'react';
import { createProduct } from '../../services/api/produtos.service';
import { getCurrentUser } from '../../services/api/auth.service';
import { ProductDraft } from '../../types/produto';
import { appendProductImages, getRemainingProductImageSlots, moveAdditionalImage, promoteAdditionalImage, selectProductImageFiles, validateProductDraft } from './product-announcement';

const initialDraft: ProductDraft = {
  title: '',
  category: '',
  technique: '',
  price: '',
  stock: '1',
  weightKg: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  description: '',
  mainImage: '',
  additionalImages: [],
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ProductAnnouncementForm() {
  const [draft, setDraft] = useState<ProductDraft>(initialDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [publishedProductId, setPublishedProductId] = useState('');

  function updateField(field: keyof ProductDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setShowSuccessModal(false);
  }

  async function handleMainImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((current) => ({ ...current, mainImage: 'Escolha um arquivo de imagem.' }));
      return;
    }
    updateField('mainImage', await fileToDataUrl(file));
  }

  async function handleAdditionalImages(event: ChangeEvent<HTMLInputElement>) {
    const files = selectProductImageFiles(
      Array.from(event.target.files ?? []),
      draft.additionalImages.length,
      Boolean(draft.mainImage),
    );
    const images = await Promise.all(files.map(fileToDataUrl));
    setDraft((current) => {
      return {
        ...current,
        ...appendProductImages(current.mainImage, current.additionalImages, images),
      };
    });
    if (images.length > 0 && !draft.mainImage) setErrors((current) => ({ ...current, mainImage: '' }));
  }

  function reorderAdditionalImage(index: number, direction: -1 | 1) {
    setDraft((current) => ({
      ...current,
      additionalImages: moveAdditionalImage(current.additionalImages, index, direction),
    }));
    setShowSuccessModal(false);
  }

  function makeMainImage(index: number) {
    setDraft((current) => ({
      ...current,
      ...promoteAdditionalImage(current.mainImage, current.additionalImages, index),
    }));
    setShowSuccessModal(false);
  }

  function validate() {
    const nextErrors = validateProductDraft(draft);
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowSuccessModal(false);
    if (!validate()) return;

    setIsSaving(true);
    try {
      const product = await createProduct(draft, getCurrentUser()?.artisanId);
      setDraft(initialDraft);
      setErrors({});
      setPublishedProductId(product.id);
      setShowSuccessModal(true);
    } catch (error) {
      setErrors((current) => ({
        ...current,
        form: error instanceof Error ? error.message : 'Não foi possível publicar a obra.',
      }));
    } finally {
      setIsSaving(false);
    }
  }

  const remainingImages = getRemainingProductImageSlots(draft.mainImage, draft.additionalImages.length);

  return (
    <form className="announcement-form" onSubmit={handleSubmit} noValidate>
      <section className="form-section">
        <div className="section-heading">
          <span className="section-number">01</span>
          <div><h2>Apresente sua obra</h2><p>Comece contando o que torna essa peça única.</p></div>
        </div>
        <div className="field-grid">
          <label className="field field-wide">Nome da obra
            <input value={draft.title} onChange={(event) => updateField('title', event.target.value)} placeholder="Ex.: Vaso Brisa do Sertão" />
            {errors.title && <small className="error">{errors.title}</small>}
          </label>
          <label className="field">Categoria
            <select value={draft.category} onChange={(event) => updateField('category', event.target.value as ProductDraft['category'])}>
              <option value="">Selecione</option><option value="ceramica">Cerâmica</option><option value="madeira">Madeira</option><option value="textil">Têxtil</option><option value="joalheria">Joalheria</option><option value="outros">Outros</option>
            </select>
            {errors.category && <small className="error">{errors.category}</small>}
          </label>
          <label className="field">Técnica
            <input value={draft.technique} onChange={(event) => updateField('technique', event.target.value)} placeholder="Ex.: Modelagem manual" />
            {errors.technique && <small className="error">{errors.technique}</small>}
          </label>
          <label className="field field-wide">Descrição da obra
            <textarea value={draft.description} onChange={(event) => updateField('description', event.target.value)} placeholder="Fale sobre a inspiração, os materiais e a história por trás da peça." rows={5} />
            <span className="character-count">{draft.description.length}/600</span>
            {errors.description && <small className="error">{errors.description}</small>}
          </label>
        </div>
      </section>

      <section className="form-section media-section">
        <div className="section-heading"><span className="section-number">02</span><div><h2>Mostre os detalhes</h2><p>Uma boa foto aproxima a pessoa da sua criação.</p></div></div>
        <div className="upload-layout">
          <label className={`main-upload ${errors.mainImage ? 'has-error' : ''}`}>
            {draft.mainImage ? <img src={draft.mainImage} alt="Prévia da foto principal" /> : <><span className="upload-icon">+</span><strong>Adicionar foto principal</strong><span>JPG ou PNG · até 5 MB</span></>}
            <input type="file" accept="image/png,image/jpeg" onChange={handleMainImage} />
          </label>
          <div className="additional-upload"><p>Outras fotos <span>(opcional, até 5 fotos no total)</span></p><label className="secondary-upload"><span>+</span> {remainingImages === 0 ? 'Limite de 5 fotos atingido' : remainingImages === 1 ? 'Adicionar mais 1 foto' : `Adicionar até ${remainingImages} fotos`}<input type="file" accept="image/png,image/jpeg" multiple disabled={remainingImages === 0} onChange={handleAdditionalImages} /></label><p className="image-order-help">A primeira foto adicionada vira a principal. Reordene as demais ou escolha outra como principal.</p><div className="thumbnail-row">{draft.additionalImages.map((image, index) => <div className="thumbnail-item" key={`${image}-${index}`}><img src={image} alt={`Prévia da foto ${index + 2}`} /><div className="thumbnail-actions"><button type="button" onClick={() => reorderAdditionalImage(index, -1)} disabled={index === 0} aria-label={`Mover foto ${index + 2} para antes`}>↑</button><button type="button" onClick={() => reorderAdditionalImage(index, 1)} disabled={index === draft.additionalImages.length - 1} aria-label={`Mover foto ${index + 2} para depois`}>↓</button><button type="button" onClick={() => makeMainImage(index)}>Tornar principal</button></div></div>)}</div></div>
        </div>
        {errors.mainImage && <small className="error">{errors.mainImage}</small>}
      </section>

      <section className="form-section">
        <div className="section-heading"><span className="section-number">03</span><div><h2>Defina sua oferta</h2><p>Esses dados ajudam a pessoa a decidir pela compra.</p></div></div>
        <div className="field-grid offer-grid">
          <label className="field">Preço da obra <div className="input-prefix"><span>R$</span><input type="number" min="0.01" step="0.01" value={draft.price} onChange={(event) => updateField('price', event.target.value)} placeholder="0,00" /></div>{errors.price && <small className="error">{errors.price}</small>}</label>
          <label className="field">Quantidade disponível <input type="number" min="1" step="1" value={draft.stock} onChange={(event) => updateField('stock', event.target.value)} />{errors.stock && <small className="error">{errors.stock}</small>}</label>
        </div>
      </section>

      <section className="form-section">
        <div className="section-heading"><span className="section-number">04</span><div><h2>Prepare o envio</h2><p>Informe o peso e as dimensões da embalagem para calcular o frete corretamente.</p></div></div>
        <div className="field-grid offer-grid">
          <label className="field">Peso para envio (kg)<input type="number" min="0.01" step="0.01" value={draft.weightKg} onChange={(event) => updateField('weightKg', event.target.value)} placeholder="0,00" />{errors.weightKg && <small className="error">{errors.weightKg}</small>}</label>
          <label className="field">Comprimento (cm)<input type="number" min="0.1" step="0.1" value={draft.lengthCm} onChange={(event) => updateField('lengthCm', event.target.value)} placeholder="0,0" />{errors.lengthCm && <small className="error">{errors.lengthCm}</small>}</label>
          <label className="field">Largura (cm)<input type="number" min="0.1" step="0.1" value={draft.widthCm} onChange={(event) => updateField('widthCm', event.target.value)} placeholder="0,0" />{errors.widthCm && <small className="error">{errors.widthCm}</small>}</label>
          <label className="field">Altura (cm)<input type="number" min="0.1" step="0.1" value={draft.heightCm} onChange={(event) => updateField('heightCm', event.target.value)} placeholder="0,0" />{errors.heightCm && <small className="error">{errors.heightCm}</small>}</label>
        </div>
      </section>

      <div className="form-footer"><p>Você poderá editar essas informações depois.</p><button type="submit" disabled={isSaving}>{isSaving ? 'Publicando...' : 'Publicar obra'}</button></div>
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      {showSuccessModal && <div className="announcement-success-backdrop" role="presentation"><section className="announcement-success-modal" role="dialog" aria-modal="true" aria-labelledby="announcement-success-title"><h2 id="announcement-success-title">Publicação concluída</h2><p>Sua obra foi publicada com sucesso! Você já pode visualizá-la nos anúncios.</p><a className="announcement-success-link" href={`/produtos/${publishedProductId}`}>Visualize seu anúncio</a></section></div>}
    </form>
  );
}