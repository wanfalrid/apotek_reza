<?php

namespace App\Enums;

enum MessageKind: string
{
    case Text = 'text';
    case Image = 'image';
    case Product = 'product';
    case System = 'system';
}
