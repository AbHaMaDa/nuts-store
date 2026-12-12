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
  currentProductId: any,
  currentSku?: string
) => {
  if (!vs) return [];
  const selectedOptions: { attributeCode: string; optionId: number }[] = [];

  const queryStart = currentUrl.indexOf('?');
  const search = queryStart >= 0 ? currentUrl.slice(queryStart).split('#')[0] : '';
  const urlParams = new URLSearchParams(search);

  const cleanCurrentPath = currentUrl.split('?')[0].replace(/\/$/, '');

  // 1. البحث عن الـ variant المطابق للمنتج المفتوح عبر productId أو SKU أو رابط المنتج
  const currentVariantItem =
    vs.items?.find((item: any) => String(item.productId) === String(currentProductId)) ||
    vs.items?.find((item: any) => currentSku && String(item.sku) === String(currentSku)) ||
    vs.items?.find((item: any) => item.url && cleanCurrentPath.endsWith(item.url.replace(/\/$/, '')));

  let newAttributes = attributes.map((attribute) => {
    const params = Array.from(urlParams.entries());
    let check = params.find(
      ([key, value]) =>
        key === attribute.attributeCode &&
        attribute.options.find((option: any) => Number(option.optionId) === parseInt(value, 10))
    );

    // 2. المطابقة من currentVariantItem
    if (!check && currentVariantItem) {
      const matchedAttr = currentVariantItem.attributes?.find(
        (attr: any) => attr.attributeCode === attribute.attributeCode
      );
      if (matchedAttr) {
        check = [attribute.attributeCode, String(matchedAttr.optionId)];
      }
    }

    // 3. المطابقة من option.productId داخل attribute.options
    if (!check && currentProductId) {
      const matchedOption = attribute.options?.find(
        (opt: any) => String(opt.productId) === String(currentProductId)
      );
      if (matchedOption) {
        check = [attribute.attributeCode, String(matchedOption.optionId)];
      }
    }

    // 4. المطابقة من رقم الوزن في رابط المنتج (مثل -50g مع "50 جرام" أو "50g")
    if (!check) {
      const weightMatch = cleanCurrentPath.match(/-(\d+)\s*(g|gm|gram|kg)/i);
      if (weightMatch) {
        const num = weightMatch[1];
        const matchedByText = attribute.options?.find((opt: any) =>
          String(opt.optionText || '').includes(num)
        );
        if (matchedByText) {
          check = [attribute.attributeCode, String(matchedByText.optionId)];
        }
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
  const { variantGroup: vs, productId, sku } = useProduct();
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
    () => processAttributes(vs, vs?.variantAttributes || [], currentProductUrl, productId, sku),
    [vs, currentProductUrl, productId, sku]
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
      productId,
      sku
    );
    setAttributes(newAttributes);
    attributeRef.current = newAttributes;
  }, [vs, productId, sku, currentProductUrl]);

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