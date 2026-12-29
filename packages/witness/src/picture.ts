/** A grey picture. */
export interface Picture {
  width: number;
  height: number;
  data: Float32Array;
}

export const emptyPicture = (width: number, height: number): Picture => ({
  width,
  height,
  data: new Float32Array(width * height),
});

/** Red, green, blue and one unused byte, as a canvas gives them, to grey. */
export function toGrey(pixels: ArrayLike<number>, width: number, height: number): Picture {
  const picture = emptyPicture(width, height);
  for (let i = 0; i < picture.data.length; i++) {
    const [r, g, b] = [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]] as [
      number,
      number,
      number,
    ];
    picture.data[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return picture;
}

/** Half the size. Each pixel is the average of four, after a light blur from the averaging. */
export function half({ width, height, data }: Picture): Picture {
  const small = emptyPicture(width >> 1, height >> 1);
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      const i = y * 2 * width + x * 2;
      small.data[y * small.width + x] =
        ((data[i] as number) +
          (data[i + 1] as number) +
          (data[i + width] as number) +
          (data[i + width + 1] as number)) /
        4;
    }
  }
  return small;
}

/** The picture in full, half and quarter size, so that large movements are small somewhere. */
export function pyramid(picture: Picture, levels = 3): Picture[] {
  const all = [picture];
  while (all.length < levels) all.push(half(all.at(-1) as Picture));
  return all;
}
