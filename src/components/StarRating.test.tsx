import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import StarRating from './StarRating';

function getStars(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.star'));
}

describe('StarRating', () => {
  it('renderiza 5 estrellas', () => {
    const { container } = render(<StarRating rating={0} />);

    expect(getStars(container)).toHaveLength(5);
  });

  it('muestra 3 llenas y 2 vacías cuando rating es 3', () => {
    const { container } = render(<StarRating rating={3} />);

    const stars = getStars(container);
    expect(stars.filter((star) => star.classList.contains('star--full'))).toHaveLength(3);
    expect(stars.filter((star) => star.classList.contains('star--empty'))).toHaveLength(2);
    expect(stars[0]).toHaveTextContent('★');
    expect(stars[2]).toHaveTextContent('★');
    expect(stars[3]).toHaveTextContent('☆');
    expect(stars[4]).toHaveTextContent('☆');
  });

  it('llama onRate(3) al hacer click en la tercera estrella si es interactive', () => {
    const onRate = vi.fn();
    const { container } = render(
      <StarRating rating={0} interactive onRate={onRate} />,
    );

    fireEvent.click(getStars(container)[2]);

    expect(onRate).toHaveBeenCalledTimes(1);
    expect(onRate).toHaveBeenCalledWith(3);
  });

  it('no llama onRate al hacer click cuando no es interactive', () => {
    const onRate = vi.fn();
    const { container } = render(<StarRating rating={0} onRate={onRate} />);

    getStars(container).forEach((star) => fireEvent.click(star));

    expect(onRate).not.toHaveBeenCalled();
  });

  it.each(['small', 'medium', 'large'] as const)(
    'aplica el tamaño %s',
    (size) => {
      const { container } = render(<StarRating rating={0} size={size} />);

      expect(container.firstElementChild).toHaveClass(`star-rating--${size}`);
    },
  );

  it('usa el tamaño medium por defecto', () => {
    const { container } = render(<StarRating rating={0} />);

    expect(container.firstElementChild).toHaveClass('star-rating--medium');
  });
});
