'use strict';

function createGlbTextures(json, addView) {
  const cache = new Map();
  const wrapping = { [THREE.RepeatWrapping]: 10497, [THREE.ClampToEdgeWrapping]: 33071,
    [THREE.MirroredRepeatWrapping]: 33648 };
  function useExtension(name) {
    json.extensionsUsed ||= [];
    if (!json.extensionsUsed.includes(name)) json.extensionsUsed.push(name);
  }
  function textureIndex(texture) {
    if (cache.has(texture)) return cache.get(texture);
    const source = texture.image;
    if (!source?.width || !source.height) return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d');
    if (texture.flipY) {
      ctx.translate(0, canvas.height);
      ctx.scale(1, -1);
    }
    ctx.drawImage(source, 0, 0);
    const encoded = atob(canvas.toDataURL('image/png').split(',')[1]);
    const bytes = Uint8Array.from(encoded, char => char.charCodeAt(0));
    json.images ||= [];
    json.samplers ||= [];
    json.textures ||= [];
    const image = json.images.push({ bufferView: addView(bytes), mimeType: 'image/png' }) - 1;
    const sampler = json.samplers.push({ wrapS: wrapping[texture.wrapS], wrapT: wrapping[texture.wrapT] }) - 1;
    const index = json.textures.push({ source: image, sampler }) - 1;
    cache.set(texture, index);
    return index;
  }
  function info(texture) {
    const index = textureIndex(texture);
    if (index === undefined) return undefined;
    const entry = { index };
    if (texture.offset.x || texture.offset.y || texture.repeat.x !== 1 || texture.repeat.y !== 1) {
      useExtension('KHR_texture_transform');
      entry.extensions = { KHR_texture_transform: {
        offset: texture.offset.toArray(), scale: texture.repeat.toArray()
      } };
    }
    return entry;
  }
  return { info, useExtension };
}
