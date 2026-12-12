import { useAppDispatch, useAppState } from '@components/common/context/app.js';
import {
  DefaultVariantAttribute,
  DefaultVariantOptionItem
} from '@components/frontStore/catalog/DefaultVariantSelectorRender.js';
import { useProduct } from '@components/frontStore/catalog/ProductContext.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import React, { useEffect, useMemo } from 'react';
import { useFormContext } from 'react-hook-form';

const processAttributes = (
  vs: any,
  attributes: any[],
  currentUrl: string,
  currentProduct: any
) => {
  if (!vs) return [];
  const selectedOptions: { attributeCode: string; optionId: number }[] = [];

  const queryStart = currentUrl.indexOf('?');
  const search = queryStart >= 0 ? currentUrl.slice(queryStart).split('#')[0] : '';
  const urlParams = new URLSearchParams(search);

  // خصائص المنتج المفتوح حالياً (نفس اللي بتظهر في جدول المواصفات زي الوزن: 50 جرام)
  const productAttrs: any[] = currentProduct?.attributes || [];

  let newAttributes = attributes.map((attribute) => {
    const params = Array.from(urlParams.entries());
    let check = params.find(
      ([key, value]) =>
        key === attribute.attributeCode &&
        attribute.options.find((option: any) => Number(option.optionId) === parseInt(value, 10))
    );

    // 1. المطابقة المباشرة من خصائص المنتج المفتوح (product.attributes)
    if (!check && productAttrs.length > 0) {
      const currentAttr = productAttrs.find(
        (a: any) => a.attributeCode === attribute.attributeCode
      );
      if (currentAttr) {
        // جرب تطابق بالـ optionId أولاً، ولو مش موجود طابق بالـ optionText (مثل "50 جرام")
        const matchedOption =
          attribute.options?.find(
            (opt: any) => Number(opt.optionId) === Number(currentAttr.optionId)
          ) ||
          attribute.options?.find(
            (opt: any) =>
              String(opt.optionText || '').trim() === String(currentAttr.optionText || '').trim()
          );

        if (matchedOption) {
          check = [attribute.attributeCode, String(matchedOption.optionId)];
        }
      }
    }

    // 2. خطة بديلة: المطابقة من vs.items عبر productId
    if (!check && currentProduct?.productId) {
      const currentVariantItem = vs.items?.find(
        (item: any) => String(item.productId) === String(currentProduct.productId)
      );
      const matchedAttr = currentVariantItem?.attributes?.find(
        (attr: any) => attr.attributeCode === attribute.attributeCode
      );
      if (matchedAttr) {
        check = [attribute.attributeCode, String(matchedAttr.optionId)];
      }
    }

    if (check) {
      const terms = [
        ...selectedOptions,
        { attributeCode: check[0], optionId: parseInt(check[1], 10) }
      ];
      const variant = vs.items.find((item: any) =>
        terms.every((attr) =>
          item.attributes.find(
            (term: any) =>
              term.attributeCode === attr.attributeCode &&
              Number(term.optionId) === Number(attr.optionId)
          )
        )
      );

      if (variant) {
        selectedOptions.push({
          attributeCode: check[0],
          optionId: parseInt(check[1], 10)
        });
        return {
          ...attribute,
          selected: true,
          selectedOption: parseInt(check[1], 10)
        };
      }
    }

    return {
      ...attribute,
      selected: false,
      selectedOption: null
    };
  });

  newAttributes = newAttributes.map((attribute) => {
    const options = attribute.options.map((option: any) => {
      const terms = selectedOptions
        .filter((selected) => selected.attributeCode !== attribute.attributeCode)
        .concat({
          attributeCode: attribute.attributeCode,
          optionId: option.optionId
        });
      const variant = vs.items.find((item: any) =>
        terms.every((attr) =>
          item.attributes.find(
            (term: any) =>
              term.attributeCode === attr.attributeCode &&
              Number(term.optionId) === Number(option.optionId)
          )
        )
      );
      return {
        ...option,
        available: !!variant
      };
    });
    return { ...attribute, options };
  });

  return newAttributes;
};

export function VariantSelector({
  AttributeRenderer = DefaultVariantAttribute,
  OptionRenderer = DefaultVariantOptionItem
}: {
  AttributeRenderer?: any;
  OptionRenderer?: any;
}) {
  const product = useProduct();
  const { variantGroup: vs, productId } = product;
  const {
    config: {
      pageMeta: {
        route: { url: currentProductUrl }
      }
    }
  } = useAppState();
  const {
    register,
    formState: { errors }
  } = useFormContext();
  const AppContextDispatch = useAppDispatch();

  const initialAttributes = useMemo(
    () => processAttributes(vs, vs?.variantAttributes || [], currentProductUrl, product),
    [vs, currentProductUrl, product]
  );

  const [attributes, setAttributes] = React.useState(initialAttributes);
  const attributeRef = React.useRef(initialAttributes);

  const validate = () => {
    return !attributeRef.current.find((a) => a.selected !== true);
  };

  useEffect(() => {
    const newAttributes = processAttributes(
      vs,
      vs?.variantAttributes || [],
      currentProductUrl,
      product
    );
    setAttributes(newAttributes);
    attributeRef.current = newAttributes;
  }, [vs, productId, product, currentProductUrl]);

  const handleOptionClick = async (attributeCode: string, optionId: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set('ajax', 'true');
    url.searchParams.set(attributeCode, optionId.toString());
    await AppContextDispatch.fetchPageData(url);
    url.searchParams.delete('ajax');
    history.pushState(null, '', url);
  };

  if (!vs || attributes.length === 0) {
    return null;
  }

  return (
    <div className="variant variant__container grid grid-cols-1 gap-2 mt-5">
      {attributes.map((attribute) => {
        const options = attribute.options.filter(
          (v: any, j: number, s: any[]) =>
            s.findIndex((o) => o.optionId === v.optionId) === j && v.productId
        );
        return (
          <AttributeRenderer
            key={attribute.attributeCode}
            attribute={attribute}
            options={options}
            onSelect={handleOptionClick}
            OptionItem={OptionRenderer}
          />
        );
      })}
      <input
        type="hidden"
        {...register('variant_selected', {
          validate: validate
        })}
      />
      {errors.variant_selected && (
        <div className="text-destructive">{_('Please select variant options')}</div>
      )}
    </div>
  );
}